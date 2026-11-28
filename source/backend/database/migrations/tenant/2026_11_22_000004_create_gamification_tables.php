<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Tambah atribut gamifikasi pada student_profiles
        Schema::table('student_profiles', function (Blueprint $table) {
            if (!Schema::hasColumn('student_profiles', 'xp_points')) {
                $table->unsignedInteger('xp_points')->default(0)->after('parent_phone');
            }
            if (!Schema::hasColumn('student_profiles', 'level')) {
                $table->unsignedSmallInteger('level')->default(1)->after('xp_points');
            }
            if (!Schema::hasColumn('student_profiles', 'streak_days')) {
                $table->unsignedSmallInteger('streak_days')->default(1)->after('level');
            }
            if (!Schema::hasColumn('student_profiles', 'badges')) {
                $table->json('badges')->nullable()->after('streak_days');
            }
        });

        // 2. Buat tabel log perolehan XP siswa (transparansi riwayat gamifikasi)
        if (!Schema::hasTable('student_xp_logs')) {
            Schema::create('student_xp_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
                $table->integer('points');
                $table->string('activity_type', 50);
                $table->string('title');
                $table->unsignedBigInteger('reference_id')->nullable();
                $table->timestamp('created_at')->useCurrent();

                $table->index(['student_id', 'created_at']);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('student_xp_logs');

        Schema::table('student_profiles', function (Blueprint $table) {
            if (Schema::hasColumn('student_profiles', 'badges')) {
                $table->dropColumn('badges');
            }
            if (Schema::hasColumn('student_profiles', 'streak_days')) {
                $table->dropColumn('streak_days');
            }
            if (Schema::hasColumn('student_profiles', 'level')) {
                $table->dropColumn('level');
            }
            if (Schema::hasColumn('student_profiles', 'xp_points')) {
                $table->dropColumn('xp_points');
            }
        });
    }
};
