<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('personal_reminders')) {
            Schema::create('personal_reminders', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('title');
                $table->text('description')->nullable();
                $table->date('reminder_date');
                $table->string('reminder_time', 10)->nullable();
                $table->string('color', 20)->default('blue');
                $table->boolean('is_completed')->default(false);
                $table->timestamps();

                $table->index(['user_id', 'reminder_date']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('personal_reminders');
    }
};
