<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('tenants', 'tenancy_db_name')) {
            Schema::table('tenants', function (Blueprint $table) {
                $table->string('tenancy_db_name')->nullable()->unique();
            });
        }

        DB::table('tenants')
            ->whereNull('tenancy_db_name')
            ->whereNotNull('database_name')
            ->update(['tenancy_db_name' => DB::raw('database_name')]);
    }

    public function down(): void
    {
        if (Schema::hasColumn('tenants', 'tenancy_db_name')) {
            Schema::table('tenants', function (Blueprint $table) {
                $table->dropUnique(['tenancy_db_name']);
                $table->dropColumn('tenancy_db_name');
            });
        }
    }
};
