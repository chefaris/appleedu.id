<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\Phase04AcademicSeeder;
use Database\Seeders\Phase05DigitalClassroomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DigitalClassroomTest extends TestCase
{
    use RefreshDatabase;

    public function test_teacher_and_student_can_access_their_digital_classroom_endpoints(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);
        $this->seed(Phase05DigitalClassroomSeeder::class);

        $teacher = User::where('username', 'guru1')->firstOrFail();
        $student = User::where('username', 'siswa')->firstOrFail();

        $this->actingAs($teacher)->getJson('/api/v1/teacher/classrooms')->assertOk();
        $this->actingAs($student)->getJson('/api/v1/student/classrooms')->assertOk();
        $this->actingAs($student)->getJson('/api/v1/teacher/classrooms')->assertForbidden();
    }

    public function test_teacher_can_bulk_import_quiz_questions(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);
        $this->seed(Phase05DigitalClassroomSeeder::class);
        $this->seed(\Database\Seeders\Phase07QuizSeeder::class);

        $teacher = User::where('username', 'guru1')->firstOrFail();
        $quiz = \App\Models\Quiz::firstOrFail();

        $payload = [
            'questions' => [
                [
                    'type' => 'multiple_choice',
                    'question' => 'Soal Impor 1: Berapa hasil 5 + 5?',
                    'default_points' => 10,
                    'options' => [
                        ['option_text' => '10', 'is_correct' => true],
                        ['option_text' => '12', 'is_correct' => false],
                    ],
                ],
                [
                    'type' => 'true_false',
                    'question' => 'Soal Impor 2: Bumi itu bulat.',
                    'default_points' => 10,
                    'options' => [
                        ['option_text' => 'Benar', 'is_correct' => true],
                        ['option_text' => 'Salah', 'is_correct' => false],
                    ],
                ],
                [
                    'type' => 'essay',
                    'question' => 'Soal Impor 3: Jelaskan pentingnya integritas.',
                    'default_points' => 20,
                ],
            ],
        ];

        $response = $this->actingAs($teacher)
            ->postJson("/api/v1/teacher/quizzes/{$quiz->id}/questions/bulk", $payload);

        $response->assertCreated()
            ->assertJson([
                'count' => 3,
            ]);

        $this->assertDatabaseHas('quizzes', ['id' => $quiz->id]);
    }
}
