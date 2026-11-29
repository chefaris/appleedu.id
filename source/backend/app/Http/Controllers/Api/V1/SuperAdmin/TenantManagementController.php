<?php

namespace App\Http\Controllers\Api\V1\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Domain;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantInvoice;
use App\Models\TenantSubscription;
use App\Services\TenantProvisioningService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
                        'max_students' => (int) $subscription->plan->max_students,
                        'max_storage_gb' => (int) $subscription->plan->max_storage_gb,
                        'max_concurrent_cbt' => (int) $subscription->plan->max_concurrent_cbt,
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
            'plan_id' => $data['plan_id'],
        ]);

        return response()->json([
            'message' => 'Sekolah berhasil didaftarkan. Arahkan DNS subdomain ke aplikasi untuk mengaktifkan akses.',
            'data' => [
                'id' => $created['tenant']->id,
                'name' => $created['tenant']->name,
                'domain' => $created['domain']->domain,
                'status' => $created['tenant']->status,
                'admin_email' => $created['admin_email'],
                'initial_password' => $created['initial_password'],
            ],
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
                'initial_password' => $created['initial_password'],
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

    public function invoices(Request $request): JsonResponse
    {
        $query = TenantInvoice::query()
            ->with(['tenant:id,name,school_code', 'plan:id,name,price_yearly'])
            ->when($request->filled('tenant_id'), fn ($q) => $q->where('tenant_id', $request->query('tenant_id')))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->query('status')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $search = trim((string) $request->query('search'));
                $q->where(function ($sub) use ($search) {
                    $sub->where('invoice_number', 'like', "%{$search}%")
                        ->orWhere('title', 'like', "%{$search}%")
                        ->orWhereHas('tenant', fn ($t) => $t->where('name', 'like', "%{$search}%")->orWhere('id', 'like', "%{$search}%"));
                });
            })
            ->latest('id');

        $invoices = $query->paginate(min(max($request->integer('per_page', 25), 1), 100));

        return response()->json([
            'data' => $invoices->items(),
            'meta' => [
                'current_page' => $invoices->currentPage(),
                'last_page' => $invoices->lastPage(),
                'per_page' => $invoices->perPage(),
                'total' => $invoices->total(),
            ],
        ]);
    }

    public function storeInvoice(Request $request): JsonResponse
    {
        $data = $request->validate([
            'tenant_id' => ['required', 'string', 'exists:tenants,id'],
            'plan_id' => ['nullable', 'integer', 'exists:subscription_plans,id'],
            'title' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:0'],
            'due_date' => ['required', 'date'],
            'period_start' => ['nullable', 'date'],
            'period_end' => ['nullable', 'date'],
            'payment_method' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['nullable', 'array'],
        ]);

        $invoiceCountToday = TenantInvoice::query()
            ->whereDate('created_at', now()->toDateString())
            ->count() + 1;
        $invoiceNumber = sprintf('INV-%s-%04d', now()->format('Ym'), $invoiceCountToday);

        $invoice = TenantInvoice::query()->create([
            'invoice_number' => $invoiceNumber,
            'tenant_id' => $data['tenant_id'],
            'plan_id' => $data['plan_id'] ?? null,
            'title' => $data['title'],
            'amount' => $data['amount'],
            'status' => 'unpaid',
            'period_start' => $data['period_start'] ?? null,
            'period_end' => $data['period_end'] ?? null,
            'due_date' => $data['due_date'],
            'payment_method' => $data['payment_method'] ?? 'Transfer Bank',
            'notes' => $data['notes'] ?? null,
            'items' => $data['items'] ?? null,
        ]);

        return response()->json([
            'message' => "Invoice {$invoice->invoice_number} berhasil dibuat.",
            'data' => $invoice->load(['tenant:id,name,school_code', 'plan:id,name']),
        ], 201);
    }

    public function updateInvoice(Request $request, int $invoice): JsonResponse
    {
        $record = TenantInvoice::query()->findOrFail($invoice);

        $data = $request->validate([
            'status' => ['sometimes', 'string', 'in:unpaid,paid,overdue,cancelled'],
            'paid_at' => ['nullable', 'date'],
            'payment_method' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        if (isset($data['status']) && $data['status'] === 'paid' && $record->status !== 'paid') {
            $record->paid_at = $data['paid_at'] ?? now();
            $tenant = Tenant::query()->find($record->tenant_id);
            if ($tenant) {
                if (in_array($tenant->status, ['suspended', 'expired', 'trial'], true)) {
                    $tenant->status = 'active';
                    $tenant->save();
                }
                if ($record->period_end) {
                    $subscription = TenantSubscription::query()
                        ->where('tenant_id', $tenant->id)
                        ->latest('id')
                        ->first();
                    if ($subscription) {
                        $subscription->ends_at = $record->period_end;
                        $subscription->is_active = true;
                        if ($record->plan_id) {
                            $subscription->plan_id = $record->plan_id;
                        }
                        $subscription->save();
                    }
                }
            }
        }

        $record->update($data);

        return response()->json([
            'message' => "Invoice {$record->invoice_number} berhasil diperbarui.",
            'data' => $record->load(['tenant:id,name,school_code', 'plan:id,name']),
        ]);
    }

    public function destroyInvoice(int $invoice): JsonResponse
    {
        $record = TenantInvoice::query()->findOrFail($invoice);
        $record->delete();

        return response()->json([
            'message' => 'Invoice berhasil dihapus.',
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
