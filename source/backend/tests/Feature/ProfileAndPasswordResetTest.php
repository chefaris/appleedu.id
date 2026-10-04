<?php

namespace Tests\Feature;

use App\Models\PasswordResetRequest;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProfileAndPasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_update_profile_and_password(): void
    {
        $user = $this->makeUser('teacher', 'profile');

        $this->actingAs($user)
            ->putJson('/api/v1/auth/me', [
                'name' => 'Nama Baru',
                'email' => 'new-profile@example.test',
                'current_password' => 'old-password',
                'password' => 'new-password-123',
                'password_confirmation' => 'new-password-123',
            ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Nama Baru')
            ->assertJsonPath('user.email', 'new-profile@example.test')
            ->assertJsonMissingPath('user.password');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Nama Baru',
            'email' => 'new-profile@example.test',
        ]);
        $this->assertTrue(Hash::check('new-password-123', $user->fresh()->password));
    }

    public function test_password_reset_request_is_generic_and_available_to_admin(): void
    {
        $user = $this->makeUser('student', 'request');

        $this->postJson('/api/v1/password-reset-requests', ['identifier' => $user->username])
            ->assertAccepted()
            ->assertJsonPath('message', 'Jika akun ditemukan, permintaan reset password akan ditinjau oleh admin.');

        $this->assertDatabaseHas('password_reset_requests', [
            'user_id' => $user->id,
            'status' => 'pending',
        ]);

        $this->postJson('/api/v1/password-reset-requests', ['identifier' => 'unknown-account'])
            ->assertAccepted()
            ->assertJsonPath('message', 'Jika akun ditemukan, permintaan reset password akan ditinjau oleh admin.');

        $admin = User::factory()->create([
            'school_id' => $user->school_id,
            'role' => 'admin',
            'password' => 'old-password',
        ]);

        $this->actingAs($admin)
            ->getJson('/api/v1/admin/password-reset-requests')
            ->assertOk()
            ->assertJsonPath('data.0.user.id', $user->id)
            ->assertJsonPath('data.0.user.username', $user->username);

        $requestId = PasswordResetRequest::query()->where('user_id', $user->id)->value('id');
        $this->actingAs($admin)
            ->putJson("/api/v1/admin/password-reset-requests/{$requestId}/reset", [
                'password' => 'manually-set-password',
                'password_confirmation' => 'manually-set-password',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('manually-set-password', $user->fresh()->password));
        $this->assertDatabaseHas('password_reset_requests', [
            'id' => $requestId,
            'status' => 'completed',
            'handled_by' => $admin->id,
        ]);
    }

    public function test_admin_cannot_reset_a_request_from_another_school(): void
    {
        $user = $this->makeUser('student', 'other');
        $this->postJson('/api/v1/password-reset-requests', ['identifier' => $user->username])->assertAccepted();
        $requestId = PasswordResetRequest::query()->where('user_id', $user->id)->value('id');
        $admin = User::factory()->create([
            'school_id' => $this->makeSchool('second-admin')->id,
            'role' => 'admin',
        ]);

        $this->actingAs($admin)
            ->putJson("/api/v1/admin/password-reset-requests/{$requestId}/reset", [
                'password' => 'manually-set-password',
                'password_confirmation' => 'manually-set-password',
            ])
            ->assertNotFound();
    }

    private function makeUser(string $role, string $suffix): User
    {
        return User::factory()->create([
            'school_id' => $this->makeSchool($suffix)->id,
            'username' => "{$role}.{$suffix}",
            'role' => $role,
            'status' => 'active',
            'password' => 'old-password',
        ]);
    }

    private function makeSchool(string $suffix): School
    {
        return School::query()->create([
            'name' => 'Sekolah '.ucfirst($suffix),
            'code' => 'TEST-'.strtoupper($suffix),
            'slug' => 'test-'.$suffix,
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
    }
}
