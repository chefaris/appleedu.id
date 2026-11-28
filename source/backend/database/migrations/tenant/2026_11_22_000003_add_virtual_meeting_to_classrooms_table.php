<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('classrooms')) {
            Schema::table('classrooms', function (Blueprint $table) {
                if (!Schema::hasColumn('classrooms', 'meeting_url')) {
                    $table->string('meeting_url', 500)->nullable()->after('description');
                }
                if (!Schema::hasColumn('classrooms', 'meeting_platform')) {
                    $table->string('meeting_platform', 50)->default('jitsi')->after('meeting_url'); // jitsi, google_meet, zoom, teams, custom
                }
                if (!Schema::hasColumn('classrooms', 'is_meeting_active')) {
                    $table->boolean('is_meeting_active')->default(false)->after('meeting_platform');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('classrooms')) {
            Schema::table('classrooms', function (Blueprint $table) {
                if (Schema::hasColumn('classrooms', 'meeting_url')) {
                    $table->dropColumn('meeting_url');
                }
                if (Schema::hasColumn('classrooms', 'meeting_platform')) {
                    $table->dropColumn('meeting_platform');
                }
                if (Schema::hasColumn('classrooms', 'is_meeting_active')) {
                    $table->dropColumn('is_meeting_active');
                }
            });
        }
    }
};
