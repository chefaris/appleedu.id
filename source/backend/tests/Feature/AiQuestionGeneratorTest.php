<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\Phase04AcademicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AiQuestionGeneratorTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);
    }

    public function test_teacher_can_generate_ai_questions(): void
    {
        $teacher = User::where('role', 'teacher')->firstOrFail();

        $response = $this->actingAs($teacher)->postJson('/api/v1/teacher/ai/generate-questions', [
            'topic' => 'Pemrograman Web Berorientasi Objek PHP',
            'count' => 3,
            'difficulty' => 'medium',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'message',
                'topic',
                'total_generated',
                'questions' => [
                    '*' => [
                        'type',
                        'question',
                        'explanation',
                        'default_points',
                        'options' => [
                            '*' => ['option_text', 'is_correct'],
                        ],
                    ],
                ],
            ]);

        $this->assertCount(3, $response->json('questions'));
    }
}
