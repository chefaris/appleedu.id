<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\School;
use App\Models\StudentProfile;
use App\Models\User;
use Database\Seeders\Phase04AcademicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WhatsappBroadcastTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);
    }

    public function test_teacher_can_fetch_whatsapp_options(): void
    {
        $teacher = User::where('role', 'teacher')->firstOrFail();

        $response = $this->actingAs($teacher)->getJson('/api/v1/whatsapp/options');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'school' => ['name', 'whatsapp_gateway_provider'],
                'class_groups',
                'templates',
            ]);
    }

    public function test_teacher_can_fetch_recipients_and_send_broadcast(): void
    {
        $teacher = User::where('role', 'teacher')->firstOrFail();
        $classGroup = ClassGroup::firstOrFail();

        // 1. Fetch recipients
        $recipientsRes = $this->actingAs($teacher)->getJson("/api/v1/whatsapp/recipients?class_group_id={$classGroup->id}");
        $recipientsRes->assertStatus(200)
            ->assertJsonStructure([
                'class_group_id',
                'total_students',
                'recipients',
            ]);

        // 2. Send broadcast
        $payload = [
            'class_group_id' => $classGroup->id,
            'message_type' => 'attendance',
            'message_body' => 'Pemberitahuan kehadiran siswa {student_name} di {school_name}.',
            'recipients' => [
                [
                    'student_name' => 'Dimas Pratama Putra',
                    'parent_name' => 'Bpk. Hendra',
                    'phone' => '081234567890',
                ],
            ],
        ];

        $sendRes = $this->actingAs($teacher)->postJson('/api/v1/whatsapp/send', $payload);
        $sendRes->assertStatus(200)
            ->assertJsonPath('total_processed', 1)
            ->assertJsonPath('results.0.recipient_phone', '6281234567890');

        // 3. Check logs
        $logsRes = $this->actingAs($teacher)->getJson('/api/v1/whatsapp/logs');
        $logsRes->assertStatus(200)
            ->assertJsonCount(1, 'logs');
    }
}
