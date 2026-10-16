<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\School;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TenantProvisioningSeeder extends Seeder
{
    public function run(): void
    {
        $tenant = tenant();
        if (! $tenant) {
            throw new \RuntimeException('Tenant context is required to seed a school database.');
        }

        $code = $tenant->school_code ?: Str::upper(Str::substr(Str::replace('-', '', $tenant->id), 0, 30));
        $school = School::query()->updateOrCreate(
            ['code' => $code],
            [
                'name' => $tenant->name,
                'slug' => Str::slug($tenant->name).'-'.Str::lower(Str::substr(hash('sha256', $tenant->id), 0, 8)),
                'timezone' => 'Asia/Jakarta',
                'is_active' => true,
            ],
        );

        DB::table('tenant_settings')->updateOrInsert(
            ['key' => 'school'],
            [
                'value' => json_encode([
                    'name' => $tenant->name,
                    'code' => $code,
                    'timezone' => 'Asia/Jakarta',
                ], JSON_THROW_ON_ERROR),
                'updated_at' => now(),
                'created_at' => now(),
            ],
        );

        $year = now()->month >= 7 ? now()->year : now()->year - 1;
        $name = $year.'/'.($year + 1);
        AcademicYear::query()->updateOrCreate(
            ['school_id' => $school->id, 'name' => $name],
            [
                'starts_on' => "{$year}-07-01",
                'ends_on' => ($year + 1).'-06-30',
                'is_active' => true,
            ],
        );
    }
}
