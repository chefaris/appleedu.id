<?php

namespace App\Http\Controllers\Api\V1\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Domain;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\User;
use App\Services\TenantProvisioningService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TenantManagementController extends Controller
{
    public function overview(): JsonResponse
    {
        $latestSubscriptionIds = TenantSubscription::query()
            ->selectRaw('MAX(id)')
            ->groupBy('tenant_id');
        $subscriptions = TenantSubscription::query()
            ->with(['plan:id,price_yearly', 'tenant:id,status'])
            ->whereIn('id', clone $latestSubscriptionIds)
            ->where('is_active', true)
            ->get();

        return response()->json([
            'data' => [
                'tenants' => Tenant::query()->count(),
                'active' => Tenant::query()->where('status', 'active')->count(),
                'trial' => Tenant::query()->where('status', 'trial')->count(),
                'suspended' => Tenant::query()->whereIn('status', ['suspended', 'expired', 'terminated'])->count(),
                'expiring' => TenantSubscription::query()
                    ->whereIn('id', clone $latestSubscriptionIds)
                    ->where('is_active', true)
                    ->whereBetween('ends_at', [now(), now()->addDays(30)])
                    ->count(),
                'expired' => TenantSubscription::query()
                    ->whereIn('id', clone $latestSubscriptionIds)
                    ->whereNotNull('ends_at')
                    ->where('ends_at', '<', now())
                    ->count(),
                'active_plans' => SubscriptionPlan::query()->where('is_active', true)->count(),
                'annual_recurring_revenue' => $subscriptions
                    ->filter(fn (TenantSubscription $subscription) => $subscription->tenant?->status === 'active'
                        && (! $subscription->ends_at || $subscription->ends_at->isFuture()))
                    ->sum(fn (TenantSubscription $subscription) => (float) ($subscription->plan?->price_yearly ?? 0)),
                'root_domain' => config('tenancy.root_domain'),
            ],
        ]);
    }

    public function plans(): JsonResponse
    {
        return response()->json([
            'data' => SubscriptionPlan::query()
                ->orderBy('price_yearly')
                ->withCount('subscriptions')
                ->get(['id', 'code', 'name', 'max_students', 'max_storage_gb', 'max_concurrent_cbt', 'price_yearly', 'features', 'is_active']),
        ]);
    }

    public function storePlan(Request $request): JsonResponse
    {
        $data = $this->validatePlan($request);
        unset($data['is_active']);
        $plan = SubscriptionPlan::query()->create($data + ['is_active' => true]);

        return response()->json([
            'message' => 'Paket berhasil dibuat.',
            'data' => $this->planPayload($plan),
        ], 201);
    }

    public function updatePlan(Request $request, int $plan): JsonResponse
    {
        $record = SubscriptionPlan::query()->findOrFail($plan);
        $data = $this->validatePlan($request, $record->id);

        if ($data === [] && ! $request->has('is_active')) {
            throw ValidationException::withMessages([
                'plan' => ['Perubahan paket wajib diisi.'],
            ]);
        }

        $record->fill($data);
        if ($request->has('is_active')) {
            $record->is_active = $request->boolean('is_active');
        }
        $record->save();

        return response()->json([
            'message' => 'Paket berhasil diperbarui.',
            'data' => $this->planPayload($record->refresh()),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $latestSubscriptionIds = TenantSubscription::query()
            ->selectRaw('MAX(id)')
            ->groupBy('tenant_id');

        $query = Tenant::query()
            ->with(['domains', 'subscriptions.plan'])
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = trim((string) $request->query('search'));
                $query->where(function ($query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('id', 'like', "%{$search}%")
                        ->orWhere('school_code', 'like', "%{$search}%")
                        ->orWhereHas('domains', fn ($domains) => $domains->where('domain', 'like', "%{$search}%"));
                });
            })
            ->when($request->filled('status') && ! in_array($request->query('status'), ['expiring', 'expired'], true), fn ($query) => $query->where('status', $request->query('status')))
            ->when($request->query('status') === 'expiring', function ($query) {
                $query->whereHas('subscriptions', fn ($subscriptions) => $subscriptions
                    ->where('is_active', true)
                    ->whereNotNull('ends_at')
                    ->whereBetween('ends_at', [now(), now()->addDays(30)])
                    ->whereIn('id', TenantSubscription::query()->selectRaw('MAX(id)')->groupBy('tenant_id')));
            })
            ->when($request->query('status') === 'expired', function ($query) {
                $query->whereHas('subscriptions', fn ($subscriptions) => $subscriptions
                    ->whereNotNull('ends_at')
                    ->where('ends_at', '<', now())
                    ->whereIn('id', TenantSubscription::query()->selectRaw('MAX(id)')->groupBy('tenant_id')));
            })
            ->when($request->filled('plan_id'), fn ($query) => $query->whereHas('subscriptions', fn ($subscriptions) => $subscriptions
                ->where('plan_id', $request->integer('plan_id'))
                ->whereIn('id', clone $latestSubscriptionIds)))
            ->orderBy('name');

        $tenants = $query->paginate(min(max($request->integer('per_page', 25), 1), 100));
        $tenants->setCollection($tenants->getCollection()->map(function (Tenant $tenant) {
                $subscription = $tenant->subscriptions->sortByDesc('id')->first();
                $endsAt = $subscription?->ends_at;

                $metrics = [
                    'students' => 0,
                    'max_students' => (int) ($subscription?->plan?->max_students ?? 250),
                    'teachers' => 0,
                    'max_teachers' => 25,
                    'cbt_sessions' => 0,
                    'max_cbt_sessions' => (int) ($subscription?->plan?->max_concurrent_cbt ?? 25),
                ];
                try {
                    $tenant->run(function () use (&$metrics) {
                        $metrics['students'] = DB::table('users')->where('role', 'student')->count();
                        $metrics['teachers'] = DB::table('users')->where('role', 'teacher')->count();
                        $metrics['cbt_sessions'] = DB::table('quizzes')->count();
                    });
                } catch (\Throwable) {
                }

                return [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'school_code' => $tenant->school_code,
                    'status' => $tenant->status,
                    'initial_admin' => data_get($tenant->settings, 'initial_admin'),
                    'domain' => $tenant->domains->firstWhere('is_primary', true)?->domain
                        ?? $tenant->domains->first()?->domain,
                    'plan' => $subscription?->plan ? [
                        'id' => $subscription->plan->id,
                        'name' => $subscription->plan->name,
                        'price_yearly' => (float) $subscription->plan->price_yearly,
                    ] : null,
                    'subscription' => $subscription ? [
                        'id' => $subscription->id,
                        'starts_at' => $subscription->starts_at?->toDateString(),
                        'ends_at' => $subscription->ends_at?->toDateString(),
                        'grace_period_ends_at' => $subscription->grace_period_ends_at?->toDateString(),
                        'is_active' => $subscription->is_active,
                    ] : null,
                    'billing_status' => $endsAt && $endsAt->isPast()
                        ? 'expired'
                        : (! $subscription || ! $subscription->is_active
                            ? 'inactive'
                            : ($endsAt && $endsAt->lte(now()->addDays(30)) ? 'expiring' : 'current')),
                    'metrics' => $metrics,
                ];
            }));

        return response()->json([
            'data' => $tenants->items(),
            'meta' => [
                'current_page' => $tenants->currentPage(),
                'last_page' => $tenants->lastPage(),
                'per_page' => $tenants->perPage(),
                'total' => $tenants->total(),
            ],
        ]);
    }

    public function store(Request $request, TenantProvisioningService $provisioning): JsonResponse
    {
        $rootDomain = config('tenancy.root_domain');
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'subdomain' => ['required', 'string', 'min:2', 'max:50', 'regex:/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/', Rule::unique('tenants', 'id')],
            'school_code' => ['nullable', 'string', 'max:30'],
            'admin_name' => ['required', 'string', 'max:150'],
            'admin_email' => ['required', 'email', 'max:255'],
            'admin_phone' => ['nullable', 'string', 'max:35'],
            'admin_username' => ['sometimes', 'required', 'string', 'max:80', 'alpha_dash'],
            'admin_password' => ['sometimes', 'required', 'string', 'min:12', 'confirmed'],
            'plan_id' => ['required', 'integer', Rule::exists('subscription_plans', 'id')->where(fn ($query) => $query->where('is_active', true))],
        ]);

        if (Domain::query()->where('domain', $data['subdomain'].'.'.$rootDomain)->exists()) {
            throw ValidationException::withMessages([
                'subdomain' => ['Subdomain ini sudah digunakan.'],
            ]);
        }

        $created = $provisioning->create([
            'id' => $data['subdomain'],
            'name' => $data['name'],
            'school_code' => $data['school_code'] ?? null,
            'admin_name' => $data['admin_name'],
            'admin_email' => $data['admin_email'],
            'admin_phone' => $data['admin_phone'] ?? null,
            'admin_username' => isset($data['admin_username']) ? mb_strtolower($data['admin_username']) : null,
            'admin_password' => $data['admin_password'] ?? null,
            'plan_id' => $data['plan_id'],
        ]);

        $payload = [
            'id' => $created['tenant']->id,
            'name' => $created['tenant']->name,
            'domain' => $created['domain']->domain,
            'status' => $created['tenant']->status,
            'admin_email' => $created['admin_email'],
            'admin_username' => $created['admin_username'],
        ];
        if (! isset($data['admin_password'])) {
            $payload['initial_password'] = $created['initial_password'];
        }

        return response()->json([
            'message' => 'Sekolah berhasil didaftarkan. Arahkan DNS subdomain ke aplikasi untuk mengaktifkan akses.',
            'data' => $payload,
        ], 201);
    }

    public function retry(Request $request, string $tenant, TenantProvisioningService $provisioning): JsonResponse
    {
        $record = Tenant::query()->findOrFail($tenant);
        $created = $provisioning->retry($record, []);

        return response()->json([
            'message' => 'Provisioning tenant berhasil diulang.',
            'data' => [
                'id' => $created['tenant']->id,
                'name' => $created['tenant']->name,
                'domain' => $created['domain']->domain,
                'status' => $created['tenant']->status,
                'admin_email' => $created['admin_email'],
                'admin_username' => $created['admin_username'],
                'initial_password' => $created['initial_password'],
            ],
        ]);
    }

    public function resetAdminPassword(Request $request, string $tenant): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string', 'min:12', 'confirmed'],
        ]);
        $record = Tenant::query()->findOrFail($tenant);
        abort_if(in_array($record->status, ['failed', 'provisioning'], true), 409, 'Tenant belum siap untuk reset password.');

        $adminDetails = data_get($record->settings, 'initial_admin', []);
        $username = mb_strtolower((string) (data_get($adminDetails, 'username')
            ?: Str::before((string) data_get($adminDetails, 'email'), '@')));
        $email = mb_strtolower((string) data_get($adminDetails, 'email'));

        $resetResult = $record->run(function () use ($validated, $username, $email) {
            $userQuery = User::query()->where('role', 'admin');
            $user = $username !== '' ? (clone $userQuery)->where('username', $username)->first() : null;
            $user ??= $email !== '' ? (clone $userQuery)->where('email', $email)->first() : null;

            // Fallback: temukan admin tenant yang aktif atau urutan pertama jika initial_admin out-of-sync
            $user ??= (clone $userQuery)->where('status', 'active')->orderBy('id')->first();
            $user ??= (clone $userQuery)->orderBy('id')->first();

            abort_unless($user, 404, 'Tidak ditemukan akun dengan role admin pada database tenant ini.');

            $user->password = $validated['password'];
            $user->setRememberToken(Str::random(60));
            if (Schema::hasTable('personal_access_tokens')) {
                $user->tokens()->delete();
            }
            $user->save();

            return [
                'id' => $user->getKey(),
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
            ];
        });

        // Sinkronisasi balik ke settings tenant central (self-healing)
        $currentSettings = $record->settings ?? [];
        $currentSettings['initial_admin'] = [
            'name' => $resetResult['name'],
            'username' => $resetResult['username'],
            'email' => $resetResult['email'],
        ];
        $record->settings = $currentSettings;
        $record->save();

        Log::notice('Tenant administrator password reset by superadmin.', [
            'tenant_id' => $record->id,
            'admin_user_id' => $resetResult['id'],
            'admin_username' => $resetResult['username'],
            'actor_id' => $request->user()->getAuthIdentifier(),
        ]);

        return response()->json([
            'message' => "Password admin ({$resetResult['username']} / {$resetResult['email']}) berhasil diatur ulang.",
            'data' => [
                'admin_username' => $resetResult['username'],
                'admin_email' => $resetResult['email'],
            ],
        ]);
    }

    public function update(Request $request, string $tenant): JsonResponse
    {
        $data = $request->validate([
            'status' => ['sometimes', 'required', Rule::in(['trial', 'active', 'grace_period', 'suspended', 'expired', 'terminated'])],
            'plan_id' => ['sometimes', 'required', 'integer', Rule::exists('subscription_plans', 'id')],
            'ends_at' => ['sometimes', 'nullable', 'date'],
            'grace_period_ends_at' => ['sometimes', 'nullable', 'date'],
        ]);

        if ($data === []) {
            throw ValidationException::withMessages([
                'tenant' => ['Perubahan status atau billing wajib diisi.'],
            ]);
        }

        $connection = config('tenancy.database.central_connection');
        $updatedTenant = DB::connection($connection)->transaction(function () use ($tenant, $data) {
            $record = Tenant::query()->findOrFail($tenant);

            if (array_key_exists('status', $data)) {
                $record->status = $data['status'];
                $record->save();
                if (in_array($data['status'], ['trial', 'active', 'grace_period'], true)) {
                    $record->subscriptions()->latest('id')->first()?->update(['is_active' => true]);
                } elseif (in_array($data['status'], ['expired', 'terminated'], true)) {
                    $record->subscriptions()->latest('id')->first()?->update(['is_active' => false]);
                }
            }

            $subscription = $record->subscriptions()->latest('id')->first();
            if (array_key_exists('plan_id', $data) || array_key_exists('ends_at', $data) || array_key_exists('grace_period_ends_at', $data)) {
                if (! $subscription && ! array_key_exists('plan_id', $data)) {
                    throw ValidationException::withMessages([
                        'plan_id' => ['Pilih paket untuk membuat billing sekolah ini.'],
                    ]);
                }

                if (array_key_exists('plan_id', $data)) {
                    $selectedPlan = SubscriptionPlan::query()->findOrFail($data['plan_id']);
                    if (! $selectedPlan->is_active && (int) $subscription?->plan_id !== (int) $selectedPlan->id) {
                        throw ValidationException::withMessages([
                            'plan_id' => ['Paket nonaktif hanya dapat dipertahankan untuk langganan sekolah yang sudah menggunakannya.'],
                        ]);
                    }
                }

                $subscription ??= new TenantSubscription([
                    'tenant_id' => $record->id,
                    'starts_at' => now(),
                    'is_active' => $record->status !== 'terminated',
                ]);
                $subscription->fill(collect($data)->only([
                    'plan_id',
                    'ends_at',
                    'grace_period_ends_at',
                ])->all());
                if ($record->status === 'terminated') {
                    $subscription->is_active = false;
                }
                $subscription->save();
            }

            return $record;
        });

        return response()->json([
            'message' => 'Status dan billing sekolah berhasil diperbarui.',
            'data' => ['id' => $updatedTenant->id, 'status' => $updatedTenant->status],
        ]);
    }

    public function destroy(Request $request, string $tenant): JsonResponse
    {
        $record = Tenant::query()->findOrFail($tenant);
        $request->validate([
            'confirm' => ['required', 'string', Rule::in([$record->id])],
        ], ['confirm.in' => 'Konfirmasi ID sekolah tidak sesuai.']);
        abort_if($record->status === 'provisioning', 409, 'Tenant sedang diproses dan belum dapat dihapus.');

        $manager = $record->database()->manager();
        $database = $record->database()->getName();
        if ($database && $manager->databaseExists($database)) {
            abort_unless($manager->deleteDatabase($record), 500, 'Database tenant gagal dihapus.');
        }

        DB::connection(config('tenancy.database.central_connection'))->transaction(function () use ($record) {
            $record->subscriptions()->delete();
            $record->domains()->delete();
            $record->delete();
        });

        Log::warning('Tenant deleted by superadmin.', [
            'tenant_id' => $record->id,
            'actor_id' => $request->user()->getAuthIdentifier(),
        ]);

        return response()->json(['message' => 'Tenant berhasil dihapus.']);
    }

    public function updateSuperAdminProfile(Request $request): JsonResponse
    {
        /** @var \App\Models\LandlordUser $user */
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:255', Rule::unique('landlord_users', 'email')->ignore($user->id)],
            'current_password' => ['nullable', 'string', function ($attribute, $value, $fail) use ($user, $request) {
                if ($request->filled('password') && (! $value || ! Hash::check($value, $user->password))) {
                    $fail('Password saat ini tidak sesuai.');
                }
            }],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ]);

        $user->name = trim($validated['name']);
        $user->email = mb_strtolower(trim($validated['email']));

        if (! empty($validated['password'])) {
            $user->password = $validated['password'];
        }

        $user->save();

        return response()->json([
            'message' => 'Profil dan kredensial akun superadmin berhasil diperbarui.',
            'user' => [
                'id' => (string) $user->id,
                'name' => $user->name,
                'username' => $user->email,
                'email' => $user->email,
                'role' => 'superadmin',
                'initials' => $user->initials,
                'school' => 'appleEdu SaaS',
                'subtitle' => 'Superadmin SaaS',
            ],
        ]);
    }

    private function validatePlan(Request $request, ?int $planId = null): array
    {
        $presence = $planId === null ? 'required' : 'sometimes';

        return $request->validate([
            'code' => [$presence, 'string', 'max:50', 'alpha_dash', Rule::unique('subscription_plans', 'code')->ignore($planId)],
            'name' => [$presence, 'string', 'max:100'],
            'max_students' => [$presence, 'integer', 'min:1'],
            'max_storage_gb' => [$presence, 'integer', 'min:1'],
            'max_concurrent_cbt' => [$presence, 'integer', 'min:1'],
            'price_yearly' => [$presence, 'numeric', 'min:0', 'max:9999999999.99'],
            'features' => [$planId === null ? 'present' : 'sometimes', 'array'],
            'features.*' => ['string', 'max:50', 'distinct'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }

    private function planPayload(SubscriptionPlan $plan): array
    {
        return [
            'id' => $plan->id,
            'code' => $plan->code,
            'name' => $plan->name,
            'max_students' => $plan->max_students,
            'max_storage_gb' => $plan->max_storage_gb,
            'max_concurrent_cbt' => $plan->max_concurrent_cbt,
            'price_yearly' => (float) $plan->price_yearly,
            'features' => $plan->features,
            'is_active' => $plan->is_active,
            'subscriptions_count' => $plan->subscriptions()->count(),
        ];
    }
}
