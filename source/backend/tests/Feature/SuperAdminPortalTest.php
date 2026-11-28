<?php

namespace Tests\Feature;

use App\Models\LandlordUser;
use App\Models\School;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\CentralDatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use App\Services\LegacyTenantDataImporter;
use Tests\TestCase;

class SuperAdminPortalTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        DB::purge('tenant');

        if (DB::connection(config('tenancy.database.central_connection'))->getSchemaBuilder()->hasTable('tenants')) {
            Tenant::query()->each(function (Tenant $tenant) {
                $manager = $tenant->database()->manager();
                $database = $tenant->database()->getName();
                if ($database && $manager->databaseExists($database)) {
                    if (! $manager->deleteDatabase($tenant)) {
                        throw new \RuntimeException("Unable to remove test tenant database [{$database}].");
                    }
                }
            });
        }

        parent::tearDown();
    }

    public function test_superadmin_can_login_and_read_the_central_dashboard(): void
    {
        $this->createSuperadmin();
        $this->createPlan();

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'superadmin@appleedu.id',
            'password' => 'appleedu123',
        ])->assertOk()
            ->assertJsonPath('user.role', 'superadmin');

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.role', 'superadmin');

        $this->getJson('/api/v1/superadmin/overview')
            ->assertOk()
            ->assertJsonPath('data.tenants', 0)
            ->assertJsonPath('data.root_domain', 'appleedu.id');
    }

    public function test_superadmin_can_register_a_school_with_a_subdomain_and_subscription(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'superadmin@appleedu.id',
            'password' => 'appleedu123',
        ])->assertOk();

        $response = $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Contoh',
            'subdomain' => 'sekolah-contoh',
            'school_code' => 'SC001',
            'admin_name' => 'Admin Contoh',
            'admin_email' => 'admin@sekolah-contoh.test',
            'plan_id' => $planId,
        ])->assertCreated()
            ->assertJsonPath('data.domain', 'sekolah-contoh.appleedu.id')
            ->assertJsonPath('data.status', 'trial')
            ->assertJsonPath('data.admin_email', 'admin@sekolah-contoh.test');

        $tenantRecord = Tenant::query()->findOrFail('sekolah-contoh');
        $this->assertMatchesRegularExpression('/^appleedu_tenant_[a-z0-9]{24}$/', $tenantRecord->database_name);
        $this->assertFileExists(database_path($tenantRecord->database_name));
        $tenantRecord->run(function () {
            $this->assertDatabaseHas('users', [
                'email' => 'admin@sekolah-contoh.test',
                'role' => 'admin',
                'status' => 'active',
            ]);
            $this->assertDatabaseHas('academic_years', [
                'school_id' => 1,
                'is_active' => true,
            ]);
        });

        $this->assertDatabaseHas('tenants', [
            'id' => 'sekolah-contoh',
            'name' => 'Sekolah Contoh',
            'status' => 'trial',
        ]);
        $this->assertDatabaseHas('domains', [
            'domain' => 'sekolah-contoh.appleedu.id',
            'tenant_id' => 'sekolah-contoh',
            'is_primary' => true,
        ]);
        $this->assertDatabaseHas('tenant_subscriptions', [
            'tenant_id' => 'sekolah-contoh',
            'plan_id' => $planId,
            'is_active' => true,
        ]);

        $this->patchJson('/api/v1/superadmin/tenants/sekolah-contoh', [
            'status' => 'active',
            'plan_id' => $planId,
            'ends_at' => '2027-10-04',
        ])->assertOk()
            ->assertJsonPath('data.status', 'active');

        $this->assertDatabaseHas('tenants', [
            'id' => 'sekolah-contoh',
            'status' => 'active',
        ]);
        $this->assertDatabaseHas('tenant_subscriptions', [
            'tenant_id' => 'sekolah-contoh',
            'plan_id' => $planId,
            'ends_at' => '2027-10-04 00:00:00',
            'is_active' => true,
        ]);

        $credentials = $response->json('data');
        $this->postJson('http://sekolah-contoh.appleedu.id/api/v1/auth/login', [
            'identifier' => $credentials['admin_email'],
            'password' => $credentials['initial_password'],
        ])->assertOk()
            ->assertJsonPath('user.role', 'admin');
    }

    public function test_superadmin_login_replaces_an_existing_school_user_session(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah',
            'code' => 'SCHOOL',
            'slug' => 'sekolah',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        $schoolUser = User::factory()->create([
            'school_id' => $school->id,
            'email' => 'admin@sekolah.test',
            'role' => 'admin',
            'status' => 'active',
        ]);
        $this->createSuperadmin();

        $this->actingAs($schoolUser)
            ->postJson('/api/v1/auth/login', [
                'identifier' => 'superadmin@appleedu.id',
                'password' => 'appleedu123',
            ])->assertOk()
            ->assertJsonPath('user.role', 'superadmin');

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.role', 'superadmin');
    }

    public function test_central_seed_populates_plans_without_creating_a_phantom_tenant(): void
    {
        $this->seed(CentralDatabaseSeeder::class);

        $planId = DB::table('subscription_plans')->where('code', 'pro')->value('id');

        $this->assertNotNull($planId);
        $this->assertDatabaseCount('tenants', 0);
        $this->assertDatabaseHas('landlord_users', ['email' => 'superadmin@appleedu.id']);
    }

    public function test_superadmin_can_create_update_and_deactivate_custom_plans(): void
    {
        $this->createSuperadmin();
        $starterPlanId = $this->createPlan();
        $this->loginSuperadmin();

        $this->postJson('/api/v1/superadmin/plans', [
            'code' => 'school-plus',
            'name' => 'School Plus',
            'max_students' => 1200,
            'max_storage_gb' => 200,
            'max_concurrent_cbt' => 350,
            'price_yearly' => 12000000,
            'features' => ['attendance', 'gradebook', 'custom_domain'],
        ])->assertCreated()
            ->assertJsonPath('data.code', 'school-plus')
            ->assertJsonPath('data.is_active', true);

        $planId = (int) DB::table('subscription_plans')->where('code', 'school-plus')->value('id');

        $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Paket Plus',
            'subdomain' => 'sekolah-paket-plus',
            'admin_name' => 'Admin Paket Plus',
            'admin_email' => 'admin@sekolah-paket-plus.test',
            'plan_id' => $planId,
        ])->assertCreated();

        $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Starter',
            'subdomain' => 'sekolah-starter',
            'admin_name' => 'Admin Starter',
            'admin_email' => 'admin@sekolah-starter.test',
            'plan_id' => $starterPlanId,
        ])->assertCreated();

        $this->patchJson('/api/v1/superadmin/plans/'.$planId, [
            'price_yearly' => 13500000,
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('data.price_yearly', 13500000)
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('subscription_plans', [
            'id' => $planId,
            'price_yearly' => 13500000,
            'is_active' => false,
        ]);

        $this->patchJson('/api/v1/superadmin/tenants/sekolah-paket-plus', [
            'plan_id' => $planId,
            'ends_at' => '2027-10-04',
        ])->assertOk();

        $this->patchJson('/api/v1/superadmin/tenants/sekolah-starter', [
            'plan_id' => $planId,
        ])->assertUnprocessable();

        $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Paket Tidak Aktif',
            'subdomain' => 'paket-tidak-aktif',
            'admin_name' => 'Admin Paket Nonaktif',
            'admin_email' => 'admin@paket-tidak-aktif.test',
            'plan_id' => $planId,
        ])->assertUnprocessable();
    }

    public function test_superadmin_can_filter_school_billing_by_expiry_and_plan(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();
        $this->loginSuperadmin();

        $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Billing Expired',
            'subdomain' => 'billing-expired',
            'admin_name' => 'Admin Billing',
            'admin_email' => 'admin@billing-expired.test',
            'plan_id' => $planId,
        ])->assertCreated();

        $this->patchJson('/api/v1/superadmin/tenants/billing-expired', [
            'status' => 'active',
            'ends_at' => '2025-01-01',
        ])->assertOk();

        $this->getJson('/api/v1/superadmin/tenants?status=expired&plan_id='.$planId)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', 'billing-expired')
            ->assertJsonPath('data.0.billing_status', 'expired')
            ->assertJsonPath('data.0.status', 'active')
            ->assertJsonPath('data.0.plan.id', $planId);
    }

    public function test_tenant_domains_isolate_student_data_and_enforce_student_quota(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();
        DB::table('subscription_plans')->where('id', $planId)->update(['max_students' => 1]);
        $this->loginSuperadmin();

        $tenantAResponse = $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah A',
            'subdomain' => 'sekolah-a',
            'admin_name' => 'Admin A',
            'admin_email' => 'admin@sekolah-a.test',
            'plan_id' => $planId,
        ])->assertCreated();
        $tenantBResponse = $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah B',
            'subdomain' => 'sekolah-b',
            'admin_name' => 'Admin B',
            'admin_email' => 'admin@sekolah-b.test',
            'plan_id' => $planId,
        ])->assertCreated();

        $tenantA = Tenant::query()->findOrFail('sekolah-a');
        $tenantB = Tenant::query()->findOrFail('sekolah-b');
        $tenantA->run(function () {
            $schoolId = (int) DB::table('schools')->value('id');
            User::query()->create([
                'school_id' => $schoolId,
                'name' => 'Siswa A',
                'username' => 'siswa-a',
                'email' => 'siswa@sekolah-a.test',
                'password' => 'password-sekolah-a',
                'role' => 'student',
                'status' => 'active',
            ]);
        });
        $tenantB->run(function () {
            $schoolId = (int) DB::table('schools')->value('id');
            User::query()->create([
                'school_id' => $schoolId,
                'name' => 'Siswa B',
                'username' => 'siswa-b',
                'email' => 'siswa@sekolah-b.test',
                'password' => 'password-sekolah-b',
                'role' => 'student',
                'status' => 'active',
            ]);
        });
        $privateFile = 'tests/'.Str::uuid().'.txt';
        try {
            $tenantA->run(fn () => Storage::disk('public')->put($privateFile, 'school-a-only'));
            $this->assertFalse($tenantB->run(
                fn () => Storage::disk('public')->exists($privateFile)
            ));
        } finally {
            $tenantA->run(fn () => Storage::disk('public')->delete($privateFile));
        }

        $adminA = $tenantAResponse->json('data');
        $hostA = 'http://sekolah-a.appleedu.id';
        $this->postJson($hostA.'/api/v1/auth/login', [
            'identifier' => $adminA['admin_email'],
            'password' => $adminA['initial_password'],
        ])->assertOk();

        $this->getJson($hostA.'/api/v1/admin/academic/students?tenant_id=sekolah-b')
            ->assertOk()
            ->assertJsonFragment(['email' => 'siswa@sekolah-a.test'])
            ->assertJsonMissing(['email' => 'siswa@sekolah-b.test']);

        $this->postJson($hostA.'/api/v1/admin/academic/students', [
            'name' => 'Siswa Kuota',
            'username' => 'siswa-kuota',
            'email' => 'siswa-kuota@sekolah-a.test',
            'password' => 'strong-password-123',
            'nis' => 'NIS-QUOTA',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('students');

        $this->getJson($hostA.'/api/v1/superadmin/overview')->assertNotFound();
    }

    public function test_legacy_school_data_can_be_imported_into_one_tenant_database(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();
        $this->loginSuperadmin();

        $tenantResponse = $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Yan',
            'subdomain' => 'yan',
            'admin_name' => 'Admin Yan',
            'admin_email' => 'admin@yan.test',
            'plan_id' => $planId,
        ])->assertCreated();

        $tenant = Tenant::query()->findOrFail('yan');
        $sourceConnection = 'legacy_import_test';
        config(["database.connections.{$sourceConnection}" => [
            'driver' => 'sqlite',
            'database' => ':memory:',
            'prefix' => '',
            'foreign_key_constraints' => true,
        ]]);
        DB::purge($sourceConnection);

        Schema::connection($sourceConnection)->create('schools', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->string('slug')->unique();
            $table->string('timezone')->default('Asia/Jakarta');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        Schema::connection($sourceConnection)->create('users', function ($table) {
            $table->id();
            $table->foreignId('school_id');
            $table->string('name');
            $table->string('username')->unique();
            $table->string('email')->unique();
            $table->string('password');
            $table->string('role');
            $table->string('status')->default('active');
            $table->string('subtitle')->nullable();
            $table->rememberToken();
            $table->timestamp('email_verified_at')->nullable();
            $table->timestamps();
        });
        Schema::connection($sourceConnection)->create('student_profiles', function ($table) {
            $table->id();
            $table->foreignId('user_id')->unique();
            $table->string('nis')->unique();
            $table->string('nisn')->nullable()->unique();
            $table->string('gender', 1)->nullable();
            $table->string('birth_place')->nullable();
            $table->date('birth_date')->nullable();
            $table->string('phone')->nullable();
            $table->string('parent_name')->nullable();
            $table->string('parent_phone')->nullable();
            $table->timestamps();
        });
        Schema::connection($sourceConnection)->create('teacher_profiles', function ($table) {
            $table->id();
            $table->foreignId('user_id')->unique();
            $table->string('employee_no')->nullable()->unique();
            $table->string('phone')->nullable();
            $table->string('expertise')->nullable();
            $table->boolean('is_homeroom_eligible')->default(true);
            $table->timestamps();
        });

        DB::connection($sourceConnection)->table('schools')->insert([
            'id' => 17,
            'name' => 'Sekolah Lama',
            'code' => 'OLD-17',
            'slug' => 'sekolah-lama',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::connection($sourceConnection)->table('users')->insert([
            [
                'id' => 31,
                'school_id' => 17,
                'name' => 'Siswa Legacy',
                'username' => 'siswa-legacy',
                'email' => 'siswa@legacy.test',
                'password' => bcrypt('legacy-password'),
                'role' => 'SISWA',
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'id' => 53,
                'school_id' => 17,
                'name' => 'Guru Legacy',
                'username' => 'guru-legacy',
                'email' => 'guru@legacy.test',
                'password' => bcrypt('legacy-password'),
                'role' => 'GURU',
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'id' => 68,
                'school_id' => 17,
                'name' => 'Admin Legacy',
                'username' => 'admin',
                'email' => 'admin@legacy.test',
                'password' => bcrypt('legacy-admin-password'),
                'role' => 'admin',
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
        DB::connection($sourceConnection)->table('student_profiles')->insert([
            'id' => 12,
            'user_id' => 31,
            'nis' => 'NIS-LEGACY-31',
            'gender' => 'L',
            'parent_name' => 'Orang Tua Siswa',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::connection($sourceConnection)->table('teacher_profiles')->insert([
            'id' => 14,
            'user_id' => 53,
            'employee_no' => 'GTK-LEGACY-53',
            'expertise' => 'Matematika',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $admin = $tenantResponse->json('data');
        $tenantAdminPasswordHash = $tenant->run(fn () => DB::table('users')
            ->where('email', $admin['admin_email'])
            ->value('password'));

        $this->artisan("tenants:import-legacy yan --source={$sourceConnection} --dry-run")
            ->expectsOutputToContain('Total baris: 6')
            ->assertSuccessful();
        $this->assertSame(1, $tenant->run(fn () => DB::table('users')->count()));
        $summary = app(LegacyTenantDataImporter::class)->import($tenant, $sourceConnection);

        $this->assertSame('yan', $summary['tenant']);
        $this->assertSame(1, $summary['students']);
        $this->assertSame(1, $summary['teachers']);
        $this->assertSame(1, DB::connection($sourceConnection)->table('schools')->count());
        $this->assertSame(3, DB::connection($sourceConnection)->table('users')->count());

        $tenant->run(function () use ($admin, $tenantAdminPasswordHash) {
            $this->assertDatabaseHas('users', [
                'email' => 'siswa@legacy.test',
                'school_id' => 17,
                'role' => 'student',
            ]);
            $this->assertDatabaseHas('users', [
                'email' => 'guru@legacy.test',
                'school_id' => 17,
                'role' => 'teacher',
            ]);
            $this->assertDatabaseHas('student_profiles', [
                'user_id' => 31,
                'nis' => 'NIS-LEGACY-31',
            ]);
            $this->assertDatabaseHas('teacher_profiles', [
                'user_id' => 53,
                'employee_no' => 'GTK-LEGACY-53',
            ]);
            $this->assertDatabaseHas('users', [
                'email' => $admin['admin_email'],
                'school_id' => 17,
                'password' => $tenantAdminPasswordHash,
                'role' => 'admin',
                'status' => 'active',
            ]);
            $this->assertDatabaseHas('users', [
                'email' => 'admin@legacy.test',
                'role' => 'admin',
            ]);
        });

        $host = 'http://yan.appleedu.id';
        $this->postJson($host.'/api/v1/auth/login', [
            'identifier' => $admin['admin_email'],
            'password' => $admin['initial_password'],
        ])->assertOk();
        $this->getJson($host.'/api/v1/admin/academic/students')
            ->assertOk()
            ->assertJsonFragment(['email' => 'siswa@legacy.test'])
            ->assertJsonPath('data.0.student_profile.nis', 'NIS-LEGACY-31');

        $tenant->run(fn () => DB::table('users')->where('email', $admin['admin_email'])->delete());
        app(LegacyTenantDataImporter::class)->import($tenant, $sourceConnection);
        $tenant->run(fn () => $this->assertDatabaseHas('users', [
            'email' => 'admin@legacy.test',
            'role' => 'admin',
            'status' => 'active',
        ]));
    }

    public function test_expired_tenant_is_read_only_and_suspended_tenant_is_blocked(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();
        $this->loginSuperadmin();
        $tenantResponse = $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Lisensi',
            'subdomain' => 'sekolah-lisensi',
            'admin_name' => 'Admin Lisensi',
            'admin_email' => 'admin@sekolah-lisensi.test',
            'plan_id' => $planId,
        ])->assertCreated();

        DB::table('tenants')->where('id', 'sekolah-lisensi')->update(['status' => 'active']);
        DB::table('tenant_subscriptions')->where('tenant_id', 'sekolah-lisensi')->update([
            'ends_at' => '2025-01-01 00:00:00',
            'grace_period_ends_at' => null,
        ]);

        $host = 'http://sekolah-lisensi.appleedu.id';
        $admin = $tenantResponse->json('data');
        $this->postJson($host.'/api/v1/auth/login', [
            'identifier' => $admin['admin_email'],
            'password' => $admin['initial_password'],
        ])->assertOk();

        $this->getJson($host.'/api/v1/admin/academic/students')
            ->assertOk();
        $this->getJson($host.'/api/v1/tenant-info')
            ->assertOk()
            ->assertJsonPath('data.license.status', 'expired');
        $this->postJson($host.'/api/v1/admin/academic/students', [
            'name' => 'Siswa Expired',
            'username' => 'siswa-expired',
            'email' => 'siswa-expired@sekolah-lisensi.test',
            'password' => 'strong-password-123',
            'nis' => 'NIS-EXPIRED',
        ])->assertStatus(402)
            ->assertJsonPath('subscription_status', 'expired');

        DB::connection(config('tenancy.database.central_connection'))
            ->table('tenants')->where('id', 'sekolah-lisensi')->update(['status' => 'suspended']);
        $this->getJson($host.'/api/v1/admin/academic/students')
            ->assertStatus(402)
            ->assertJsonPath('subscription_status', 'suspended');
    }

    public function test_school_admin_cannot_access_central_plan_management(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah',
            'code' => 'SCHOOL',
            'slug' => 'sekolah',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        $schoolAdmin = User::factory()->create([
            'school_id' => $school->id,
            'role' => 'admin',
            'status' => 'active',
        ]);

        $this->actingAs($schoolAdmin)
            ->getJson('/api/v1/superadmin/plans')
            ->assertUnauthorized();
    }

    private function createSuperadmin(): void
    {
        LandlordUser::query()->create([
            'name' => 'Super Admin',
            'email' => 'superadmin@appleedu.id',
            'password' => 'appleedu123',
            'role' => 'superadmin',
        ]);
    }

    private function createPlan(): int
    {
        return (int) DB::table('subscription_plans')->insertGetId([
            'code' => 'starter',
            'name' => 'Starter',
            'max_students' => 250,
            'max_storage_gb' => 25,
            'max_concurrent_cbt' => 25,
            'price_yearly' => 4500000,
            'features' => json_encode(['attendance', 'gradebook']),
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function loginSuperadmin(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'superadmin@appleedu.id',
            'password' => 'appleedu123',
        ])->assertOk();
    }
}
