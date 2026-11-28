<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('personal_reminders')) {
            Schema::table('personal_reminders', function (Blueprint $table) {
                if (! Schema::hasColumn('personal_reminders', 'is_global')) {
                    $table->boolean('is_global')->default(false)->after('is_completed');
                }
                if (! Schema::hasColumn('personal_reminders', 'audience')) {
                    $table->string('audience', 20)->default('all')->after('is_global'); // all, teacher, student
                }
                if (! Schema::hasColumn('personal_reminders', 'creator_role')) {
                    $table->string('creator_role', 30)->nullable()->after('audience');
                }
                $table->index(['is_global', 'audience', 'reminder_date'], 'reminders_global_audience_idx');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('personal_reminders')) {
            Schema::table('personal_reminders', function (Blueprint $table) {
                if (Schema::hasColumn('personal_reminders', 'creator_role')) {
                    $table->dropColumn('creator_role');
                }
                if (Schema::hasColumn('personal_reminders', 'audience')) {
                    $table->dropColumn('audience');
                }
                if (Schema::hasColumn('personal_reminders', 'is_global')) {
                    $table->dropColumn('is_global');
                }
            });
        }
    }
};
