<?php

namespace Tests\Feature;

use App\Models\LandlordUser;
use App\Models\Assignment;
use App\Models\AssignmentAttachment;
use App\Models\AssignmentSubmission;
use App\Models\LearningMaterial;
use App\Models\School;
use App\Models\SubmissionFile;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\CentralDatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Artisan;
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

    public function test_superadmin_can_choose_tenant_admin_credentials_and_reset_the_password(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'superadmin@appleedu.id',
            'password' => 'appleedu123',
        ])->assertOk();

        $created = $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Kredensial',
            'subdomain' => 'sekolah-kredensial',
            'admin_name' => 'Admin Kredensial',
            'admin_email' => 'admin@kredensial.test',
            'admin_username' => 'admin-kredensial',
            'admin_password' => 'Initial-Tenant-Password-123',
            'admin_password_confirmation' => 'Initial-Tenant-Password-123',
            'plan_id' => $planId,
        ])->assertCreated()
            ->assertJsonPath('data.admin_username', 'admin-kredensial')
            ->assertJsonPath('data.admin_email', 'admin@kredensial.test')
            ->assertJsonMissingPath('data.initial_password');

        $tenant = Tenant::query()->findOrFail('sekolah-kredensial');
        $tenant->run(function () {
            $user = User::query()->where('username', 'admin-kredensial')->firstOrFail();
            $this->assertNotSame('Initial-Tenant-Password-123', $user->getRawOriginal('password'));
        });

        $this->postJson('/api/v1/superadmin/tenants/sekolah-kredensial/admin-password', [
            'password' => 'Reset-Tenant-Password-456',
            'password_confirmation' => 'Reset-Tenant-Password-456',
        ])->assertOk()
            ->assertJsonMissingPath('data.password')
            ->assertJsonMissingPath('data.initial_password');

        $this->postJson('http://sekolah-kredensial.appleedu.id/api/v1/auth/login', [
            'identifier' => 'admin-kredensial',
            'password' => 'Initial-Tenant-Password-123',
        ])->assertUnprocessable();

        $this->postJson('http://sekolah-kredensial.appleedu.id/api/v1/auth/login', [
            'identifier' => 'admin-kredensial',
            'password' => 'Reset-Tenant-Password-456',
        ])->assertOk()
            ->assertJsonPath('user.role', 'admin');
    }

    public function test_superadmin_can_delete_a_tenant_with_confirmation(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'superadmin@appleedu.id',
            'password' => 'appleedu123',
        ])->assertOk();

        $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Sekolah Hapus',
            'subdomain' => 'sekolah-hapus',
            'admin_name' => 'Admin Hapus',
            'admin_email' => 'admin@hapus.test',
            'admin_username' => 'admin-hapus',
            'admin_password' => 'Initial-Tenant-Password-123',
            'admin_password_confirmation' => 'Initial-Tenant-Password-123',
            'plan_id' => $planId,
        ])->assertCreated();

        $database = Tenant::query()->findOrFail('sekolah-hapus')->database()->getName();

        $this->deleteJson('/api/v1/superadmin/tenants/sekolah-hapus', ['confirm' => 'salah'])
            ->assertUnprocessable();
        $this->assertNotNull(Tenant::query()->find('sekolah-hapus'));

        $this->deleteJson('/api/v1/superadmin/tenants/sekolah-hapus', ['confirm' => 'sekolah-hapus'])
            ->assertOk();

        $this->assertNull(Tenant::query()->find('sekolah-hapus'));
        $this->assertDatabaseMissing('domains', ['tenant_id' => 'sekolah-hapus']);
        $this->assertDatabaseMissing('tenant_subscriptions', ['tenant_id' => 'sekolah-hapus']);
        $this->assertNotEmpty($database);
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

    public function test_tenant_demo_files_command_installs_idempotent_files_for_admin_teacher_and_student(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();
        $this->loginSuperadmin();

        $createdTenant = $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Pratama Demo Files',
            'subdomain' => 'pratama-demo-files',
            'admin_name' => 'Admin Pratama',
            'admin_email' => 'admin@pratama-files.test',
            'plan_id' => $planId,
        ])->assertCreated();

        $tenant = Tenant::query()->findOrFail('pratama-demo-files');
        Storage::fake('public');
        $this->assertSame(0, Artisan::call('tenants:seed-demo-files', ['domain' => 'pratama-demo-files.appleedu.id']));
        $firstRunOutput = Artisan::output();
        $this->assertSame(0, Artisan::call('tenants:seed-demo-files', ['domain' => 'pratama-demo-files.appleedu.id']));
        $this->assertStringNotContainsString('password sementara=', Artisan::output());

        $fileIds = $tenant->run(function () {
            $this->assertSame(1, User::query()->where('username', 'demo-guru-files')->count());
            $this->assertSame(1, User::query()->where('username', 'demo-murid-files')->count());
            $this->assertSame(1, DB::table('class_groups')->where('name', 'DEMO-FILE-PORTAL')->count());
            $this->assertSame(1, DB::table('classrooms')->where('title', 'Kelas Uji Portal (DEMO)')->count());
            $this->assertSame(1, DB::table('course_sections')->where('title', 'Dokumen Uji Portal (DEMO)')->count());
            $this->assertSame(1, Assignment::query()->where('title', 'Tugas Uji Lampiran Portal (DEMO)')->count());
            $this->assertSame(1, LearningMaterial::query()->where('original_name', 'materi-demo.txt')->count());
            $this->assertSame(1, AssignmentAttachment::query()->where('original_name', 'lampiran-tugas-demo.txt')->count());
            $this->assertSame(1, AssignmentSubmission::query()->whereHas('files', fn ($query) => $query->where('original_name', 'jawaban-murid-demo.txt'))->count());
            $this->assertSame(1, SubmissionFile::query()->where('original_name', 'jawaban-murid-demo.txt')->count());
            $this->assertDatabaseHas('learning_materials', [
                'original_name' => 'materi-demo.txt',
                'mime_type' => 'text/plain',
                'is_published' => true,
            ]);

            return [
                'material' => LearningMaterial::query()->where('original_name', 'materi-demo.txt')->value('id'),
                'attachment' => AssignmentAttachment::query()->where('original_name', 'lampiran-tugas-demo.txt')->value('id'),
                'submission' => SubmissionFile::query()->where('original_name', 'jawaban-murid-demo.txt')->value('id'),
            ];
        });

        $host = 'http://pratama-demo-files.appleedu.id';
        $admin = $createdTenant->json('data');
        $this->postJson($host.'/api/v1/auth/login', [
            'identifier' => $admin['admin_email'],
            'password' => $admin['initial_password'],
        ])->assertOk();
        $this->get($host.'/api/v1/material-files/'.$fileIds['material'])->assertOk();
        $this->get($host.'/api/v1/assignment-files/attachment/'.$fileIds['attachment'])->assertOk();
        $this->get($host.'/api/v1/assignment-files/submission/'.$fileIds['submission'])->assertOk();

        preg_match('/Akun demo baru \(guru\): username=([^ ]+) email=([^ ]+) password sementara=([^\r\n]+)/', $firstRunOutput, $teacherCredentials);
        preg_match('/Akun demo baru \(murid\): username=([^ ]+) email=([^ ]+) password sementara=([^\r\n]+)/', $firstRunOutput, $studentCredentials);
        $this->assertCount(4, $teacherCredentials);
        $this->assertCount(4, $studentCredentials);

        $this->postJson($host.'/api/v1/auth/login', [
            'identifier' => $teacherCredentials[1],
            'password' => $teacherCredentials[3],
        ])->assertOk();
        $this->get($host.'/api/v1/material-files/'.$fileIds['material'])->assertOk();
        $this->get($host.'/api/v1/assignment-files/attachment/'.$fileIds['attachment'])->assertOk();
        $this->get($host.'/api/v1/assignment-files/submission/'.$fileIds['submission'])->assertOk();

        $this->postJson($host.'/api/v1/auth/login', [
            'identifier' => $studentCredentials[1],
            'password' => $studentCredentials[3],
        ])->assertOk();
        $this->get($host.'/api/v1/material-files/'.$fileIds['material'])->assertOk();
        $this->get($host.'/api/v1/assignment-files/attachment/'.$fileIds['attachment'])->assertOk();
        $this->get($host.'/api/v1/assignment-files/submission/'.$fileIds['submission'])->assertOk();
    }

    public function test_tenant_demo_portal_command_populates_idempotent_master_and_teacher_data(): void
    {
        $this->createSuperadmin();
        $planId = $this->createPlan();
        $this->loginSuperadmin();

        $this->postJson('/api/v1/superadmin/tenants', [
            'name' => 'Pratama Demo Portal',
            'subdomain' => 'pratama-demo-portal',
            'admin_name' => 'Admin Pratama',
            'admin_email' => 'admin@pratama-portal.test',
            'plan_id' => $planId,
        ])->assertCreated();

        $tenant = Tenant::query()->findOrFail('pratama-demo-portal');
        Storage::fake('public');
        $domain = 'pratama-demo-portal.appleedu.id';
        $this->assertSame(0, Artisan::call('tenants:seed-demo-files', ['domain' => $domain]));
        $fileCommandOutput = Artisan::output();
        $this->assertSame(0, Artisan::call('tenants:seed-demo-portal', ['domain' => $domain]));
        $firstRunOutput = Artisan::output();
        $this->assertSame(0, Artisan::call('tenants:seed-demo-portal', ['domain' => $domain]));
        $this->assertStringNotContainsString('password sementara=', Artisan::output());

        preg_match_all('/password sementara=([^\r\n]+)/', $firstRunOutput, $newPasswords);
        $this->assertCount(5, $newPasswords[1]);

        $tenant->run(function (): void {
            $this->assertSame(1, User::query()->where('username', 'demo-guru-files')->count());
            $this->assertSame(6, User::query()->where('role', 'student')->where('username', 'like', 'demo-%')->count());
            $this->assertSame(2, DB::table('class_groups')->where('name', 'like', 'DEMO-PORTAL-%')->count());
            $this->assertSame(3, DB::table('subjects')->where('code', 'like', 'DEMO-%')->count());
            $this->assertSame(7, DB::table('classrooms')->count());
            $this->assertSame(13, DB::table('assignments')->count());
            $this->assertSame(6, DB::table('quizzes')->count());
            $this->assertSame(18, DB::table('final_grade_records')->count());
            $this->assertSame(30, DB::table('attendance_sessions')->count());
            $this->assertSame(6, DB::table('student_profiles')->where('nis', 'like', 'DEMO-NIS-%')->count());
            $this->assertSame(6, DB::table('assignments')->where('title', 'Latihan Terstruktur (DEMO)')->count());
            $this->assertGreaterThan(0, DB::table('quizzes')->where('closes_at', '>', now())->count());
        });

        preg_match('/Akun demo baru \(guru\): username=([^ ]+) email=([^ ]+) password sementara=([^\r\n]+)/', $fileCommandOutput, $teacherCredentials);
        $this->assertCount(4, $teacherCredentials);
        $host = 'http://'.$domain;
        $this->postJson($host.'/api/v1/auth/login', [
            'identifier' => $teacherCredentials[1],
            'password' => $teacherCredentials[3],
        ])->assertOk();
        $this->getJson($host.'/api/v1/teacher/classrooms')->assertOk()->assertJsonCount(7, 'data');
        $this->getJson($host.'/api/v1/teacher/assignments')->assertOk()->assertJsonCount(13, 'data');
        $this->getJson($host.'/api/v1/teacher/quizzes')->assertOk()->assertJsonCount(6, 'data');
        $this->getJson($host.'/api/v1/teacher/attendance/sessions')->assertOk()->assertJsonCount(30, 'data');
        $this->getJson($host.'/api/v1/teacher/gradebooks')->assertOk()->assertJsonCount(7, 'data');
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
