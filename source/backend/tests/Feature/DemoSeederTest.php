<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_populates_the_operational_demo_dataset(): void
    {
        $this->seed();

        $this->assertDatabaseCount('schools', 1);
        $this->assertDatabaseCount('users', 26);
        $this->assertDatabaseCount('academic_years', 2);
        $this->assertDatabaseCount('majors', 3);
        $this->assertDatabaseCount('class_groups', 7);
        $this->assertDatabaseCount('subjects', 10);
        $this->assertDatabaseCount('classrooms', 31);
        $this->assertDatabaseCount('course_sections', 60);
        $this->assertDatabaseCount('learning_materials', 64);
        $this->assertDatabaseCount('assignments', 3);
        $this->assertDatabaseCount('quiz_questions', 10);
        $this->assertDatabaseCount('quiz_attempts', 4);
        $this->assertDatabaseCount('announcements', 3);
        $this->assertDatabaseCount('attendance_sessions', 30);
        $this->assertDatabaseCount('attendance_records', 119);
        $this->assertDatabaseCount('assignment_submissions', 4);
        $this->assertDatabaseCount('rubric_scores', 12);
        $this->assertDatabaseCount('final_grade_records', 4);

        $this->assertDatabaseHas('users', [
            'username' => 'admin',
            'email' => 'admin@appleedu.id',
        ]);
        $this->assertDatabaseHas('users', [
            'username' => 'siswa',
            'email' => 'siswa@appleedu.id',
        ]);
        $this->assertDatabaseHas('student_profiles', ['nis' => '2026101']);
        $this->assertDatabaseHas('schools', [
            'name' => 'SMK Pratama Kreatif Mandiri',
            'email' => 'info@appleedu.id',
        ]);
        $this->assertDatabaseHas('gradebook_settings', [
            'formative_weight' => 30,
            'summative_weight' => 30,
            'midterm_weight' => 20,
            'final_exam_weight' => 20,
        ]);
    }
}
