<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_login_with_username_without_selecting_a_role(): void
    {
        $user = $this->makeUser('student');

        $response = $this->postJson('/api/v1/auth/login', [
            'identifier' => $user->username,
            'password' => 'appleedu123',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('user.username', $user->username)
            ->assertJsonPath('user.role', 'student');

        $this->assertAuthenticatedAs($user);
    }

    public function test_invalid_password_is_rejected(): void
    {
        $user = $this->makeUser('student');

        $this->postJson('/api/v1/auth/login', [
            'identifier' => $user->username,
            'password' => 'salah-password',
            'role' => 'student',
        ])->assertUnprocessable();
    }

    public function test_user_can_login_with_email_without_selecting_a_role(): void
    {
        $user = $this->makeUser('teacher');

        $this->postJson('/api/v1/auth/login', [
            'identifier' => $user->email,
            'password' => 'appleedu123',
        ])->assertOk()
            ->assertJsonPath('user.email', $user->email)
            ->assertJsonPath('user.role', 'teacher');
    }

    public function test_super_admin_profile_uses_the_admin_role_for_routing(): void
    {
        $user = $this->makeUser('super_admin');

        $this->actingAs($user)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.role', 'admin');
    }

    public function test_tenant_role_migration_normalizes_legacy_roles_for_database_queries(): void
    {
        $expectedRoles = [
            'super_admin' => 'admin',
            'superadmin' => 'admin',
            'super-admin' => 'admin',
            'guru' => 'teacher',
            'siswa' => 'student',
        ];

        foreach ($expectedRoles as $legacyRole => $expectedRole) {
            $user = $this->makeUser($legacyRole);
            DB::table('users')->where('id', $user->id)->update(['role' => ' '.strtoupper($legacyRole).' ']);
        }

        $migration = require database_path('migrations/tenant/2026_10_07_000001_normalize_tenant_user_roles.php');
        $migration->up();

        foreach ($expectedRoles as $legacyRole => $expectedRole) {
            $this->assertDatabaseHas('users', [
                'username' => $legacyRole.'.test',
                'role' => $expectedRole,
            ]);
        }
    }

    public function test_authenticated_user_can_read_profile(): void
    {
        $user = $this->makeUser('teacher');

        $this->actingAs($user)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.role', 'teacher');
    }

    public function test_role_middleware_blocks_other_roles(): void
    {
        $user = $this->makeUser('student');

        $this->actingAs($user)
            ->getJson('/api/v1/admin/ping')
            ->assertForbidden();
    }

    public function test_tenant_portal_routes_are_limited_to_the_matching_role(): void
    {
        $routes = [
            'admin' => '/api/v1/admin/ping',
            'teacher' => '/api/v1/teacher/ping',
            'student' => '/api/v1/student/ping',
        ];
        $expectedStatuses = [
            'admin' => ['admin' => 200, 'teacher' => 403, 'student' => 403],
            'teacher' => ['admin' => 403, 'teacher' => 200, 'student' => 403],
            'student' => ['admin' => 403, 'teacher' => 403, 'student' => 200],
        ];

        foreach ($expectedStatuses as $role => $statuses) {
            $user = $this->makeUser($role);
            foreach ($statuses as $routeRole => $status) {
                $this->actingAs($user)
                    ->getJson($routes[$routeRole])
                    ->assertStatus($status);
            }
        }
    }

    public function test_tenant_subdomain_frontend_is_treated_as_a_stateful_sanctum_client(): void
    {
        $request = Request::create(
            'http://pratama.localhost:8000/api/v1/auth/me',
            'GET',
            server: ['HTTP_REFERER' => 'http://pratama.localhost:5173/student'],
        );

        $this->assertTrue(EnsureFrontendRequestsAreStateful::fromFrontend($request));
    }

    private function makeUser(string $role): User
    {
        $school = School::query()->create([
            'name' => 'Sekolah Test',
            'code' => 'TEST-'.strtoupper($role),
            'slug' => 'test-'.$role,
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);

        return User::factory()->create([
            'school_id' => $school->id,
            'username' => $role.'.test',
            'role' => $role,
            'status' => 'active',
            'subtitle' => ucfirst($role),
            'password' => 'appleedu123',
        ]);
    }
}
