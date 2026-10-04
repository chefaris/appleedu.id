<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('gradebook_settings', function (Blueprint $table) {
            $table->decimal('formative_weight', 5, 2)->default(30);
            $table->decimal('summative_weight', 5, 2)->default(30);
            $table->decimal('midterm_weight', 5, 2)->default(20);
            $table->decimal('final_exam_weight', 5, 2)->default(20);
        });
    }

    public function down(): void
    {
        Schema::table('gradebook_settings', function (Blueprint $table) {
            $table->dropColumn(['formative_weight', 'summative_weight', 'midterm_weight', 'final_exam_weight']);
        });
    }
};
