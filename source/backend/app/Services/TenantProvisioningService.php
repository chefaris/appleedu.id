<?php

namespace App\Services;

use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\User;
use Database\Seeders\TenantProvisioningSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class TenantProvisioningService
{
    public function create(array $attributes): array
    {
        $tenantId = Str::lower($attributes['id']);
        $central = config('tenancy.database.central_connection');

        $tenant = DB::connection($central)->transaction(function () use ($attributes, $tenantId) {
            $plan = SubscriptionPlan::query()
                ->whereKey($attributes['plan_id'])
                ->where('is_active', true)
                ->lockForUpdate()
                ->firstOrFail();

            $tenant = Tenant::query()->create([
                'id' => $tenantId,
                'name' => $attributes['name'],
                'school_code' => $attributes['school_code'] ?: $this->generatedSchoolCode($tenantId),
                'status' => 'provisioning',
                'settings' => [
                    'features' => ['attendance', 'courses', 'gradebook', 'quizzes'],
                    'initial_admin' => [
                        'name' => $attributes['admin_name'],
                        'username' => mb_strtolower($attributes['admin_username'] ?? Str::before($attributes['admin_email'], '@')),
                        'email' => mb_strtolower($attributes['admin_email']),
                    ],
                ],
            ]);

            $tenant->domains()->create([
                'domain' => $tenantId.'.'.config('tenancy.root_domain'),
                'is_primary' => true,
            ]);
            if (app()->environment(['local', 'testing']) && config('tenancy.root_domain') !== 'localhost') {
                $tenant->domains()->create([
                    'domain' => $tenantId.'.localhost',
                    'is_primary' => false,
                ]);
            }

            $tenant->subscriptions()->create([
                'plan_id' => $plan->id,
                'starts_at' => now(),
                'ends_at' => now()->addDays(14),
                'is_active' => false,
            ]);

            return $tenant;
        });

        return $this->provision($tenant, $attributes);
    }

    public function retry(Tenant $tenant, array $attributes): array
    {
        if ($tenant->status !== 'failed') {
            throw new RuntimeException('Only failed tenant provisioning can be retried.');
        }

        return $this->provision($tenant, $attributes);
    }

    private function provision(Tenant $tenant, array $attributes): array
    {
        $attributes['admin_name'] ??= data_get($tenant->settings, 'initial_admin.name');
        $attributes['admin_email'] ??= data_get($tenant->settings, 'initial_admin.email');
        $attributes['admin_username'] ??= data_get($tenant->settings, 'initial_admin.username')
            ?: mb_strtolower(Str::before($attributes['admin_email'] ?? '', '@'));
        if (! $attributes['admin_name'] || ! $attributes['admin_email']) {
            throw new RuntimeException('Initial school administrator details are missing.');
        }

        $manager = null;
        $createdDatabase = false;

        try {
            $manager = $tenant->database()->manager();
            $previousDatabase = $tenant->database()->getName();
            if ($previousDatabase && $manager->databaseExists($previousDatabase)) {
                $manager->deleteDatabase($tenant);
            }

            $databaseName = config('tenancy.database.prefix').Str::lower(Str::random(24));
            $tenant->setInternal('db_name', $databaseName);
            $tenant->database_name = $databaseName;
            $tenant->status = 'provisioning';
            $tenant->save();

            $manager->createDatabase($tenant);
            $createdDatabase = true;

            $exitCode = Artisan::call('tenants:migrate', [
                '--tenants' => [$tenant->id],
                '--force' => true,
            ]);
            if ($exitCode !== 0) {
                throw new RuntimeException('Tenant migration failed: '.trim(Artisan::output()));
            }

            $exitCode = Artisan::call('tenants:seed', [
                '--tenants' => [$tenant->id],
                '--class' => TenantProvisioningSeeder::class,
                '--force' => true,
            ]);
            if ($exitCode !== 0) {
                throw new RuntimeException('Tenant seeding failed: '.trim(Artisan::output()));
            }

            $initialPassword = $attributes['admin_password'] ?? Str::random(24);
            $tenant->run(function () use ($tenant, $attributes, $initialPassword) {
                $schoolId = DB::table('schools')->where('code', $tenant->school_code)->value('id');
                if (! $schoolId) {
                    throw new RuntimeException('Provisioning seeder did not create the school record.');
                }

                User::query()->updateOrCreate(
                    ['email' => mb_strtolower($attributes['admin_email'])],
                    [
                        'school_id' => $schoolId,
                        'name' => $attributes['admin_name'],
                        'username' => mb_strtolower($attributes['admin_username']),
                        'phone' => $attributes['admin_phone'] ?? null,
                        'password' => $initialPassword,
                        'role' => 'admin',
                        'status' => 'active',
                        'subtitle' => 'Administrator Sekolah',
                        'email_verified_at' => now(),
                    ],
                );
            });

            $tenant->status = 'trial';
            $tenant->save();
            $tenant->subscriptions()->latest('id')->update(['is_active' => true]);

            return [
                'tenant' => $tenant->refresh(),
                'domain' => $tenant->domains()->where('is_primary', true)->firstOrFail(),
                'initial_password' => $initialPassword,
                'admin_username' => mb_strtolower($attributes['admin_username']),
                'admin_email' => mb_strtolower($attributes['admin_email']),
            ];
        } catch (Throwable $exception) {
            if (tenancy()->initialized) {
                try {
                    tenancy()->end();
                } catch (Throwable $revertException) {
                    Log::critical('Tenant context could not be fully reverted after provisioning failure.', [
                        'tenant_id' => $tenant->id,
                        'exception' => $revertException,
                    ]);
                }
            }

            try {
                if ($manager && $createdDatabase && $manager->databaseExists($tenant->database()->getName())) {
                    $manager->deleteDatabase($tenant);
                }
            } catch (Throwable $cleanupException) {
                Log::critical('Tenant provisioning database cleanup failed.', [
                    'tenant_id' => $tenant->id,
                    'database_name' => $tenant->database()->getName(),
                    'exception' => $cleanupException,
                ]);
            }

            DB::connection(config('tenancy.database.central_connection'))
                ->transaction(function () use ($tenant) {
                    $tenant->refresh();
                    $tenant->status = 'failed';
                    $tenant->save();
                    $tenant->subscriptions()->latest('id')->update(['is_active' => false]);
                });

            Log::error('Tenant provisioning failed.', [
                'tenant_id' => $tenant->id,
                'database_name' => $tenant->database_name,
                'exception' => $exception,
            ]);

            throw $exception;
        }
    }

    private function generatedSchoolCode(string $tenantId): string
    {
        return 'SCH-'.Str::upper(Str::substr(hash('sha256', $tenantId), 0, 12));
    }
}
