<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('class_schedules')) {
            Schema::create('class_schedules', function (Blueprint $table) {
                $table->id();
                $table->foreignId('school_id')->nullable()->constrained()->cascadeOnDelete();
                $table->foreignId('class_group_id')->constrained('class_groups')->cascadeOnDelete();
                $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
                $table->unsignedTinyInteger('day_of_week'); // 1=Senin, 2=Selasa, 3=Rabu, 4=Kamis, 5=Jumat, 6=Sabtu, 7=Minggu
                $table->string('start_time', 10); // e.g. "07:30"
                $table->string('end_time', 10);   // e.g. "09:00"
                $table->string('room', 100)->nullable();
                $table->string('notes')->nullable();
                $table->timestamps();

                $table->index(['class_group_id', 'day_of_week']);
                $table->index(['teacher_id', 'day_of_week']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('class_schedules');
    }
};
