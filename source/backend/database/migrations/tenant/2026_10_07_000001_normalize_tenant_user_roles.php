<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        foreach ([
            'super_admin' => 'admin',
            'superadmin' => 'admin',
            'super-admin' => 'admin',
            'admin' => 'admin',
            'guru' => 'teacher',
            'teacher' => 'teacher',
            'siswa' => 'student',
            'student' => 'student',
        ] as $legacyRole => $normalizedRole) {
            DB::table('users')
                ->whereRaw('LOWER(TRIM(role)) = ?', [$legacyRole])
                ->update(['role' => $normalizedRole]);
        }
    }

    public function down(): void
    {
        // Legacy role spellings cannot be restored unambiguously.
    }
};
