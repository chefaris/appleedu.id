<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CentralDatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('subscription_plans')->updateOrInsert(
            ['code' => 'starter'],
            [
                'name' => 'Starter',
                'max_students' => 250,
                'max_storage_gb' => 25,
                'max_concurrent_cbt' => 25,
                'price_yearly' => 4500000,
                'features' => json_encode(['attendance', 'gradebook']),
                'is_active' => true,
            ],
        );

        DB::table('subscription_plans')->updateOrInsert(
            ['code' => 'pro'],
            [
                'name' => 'Pro',
                'max_students' => 750,
                'max_storage_gb' => 120,
                'max_concurrent_cbt' => 250,
                'price_yearly' => 9500000,
                'features' => json_encode(['attendance', 'gradebook', 'quizzes', 'reports']),
                'is_active' => true,
            ],
        );

        DB::table('subscription_plans')->updateOrInsert(
            ['code' => 'enterprise'],
            [
                'name' => 'Enterprise',
                'max_students' => 2000,
                'max_storage_gb' => 500,
                'max_concurrent_cbt' => 1000,
                'price_yearly' => 25000000,
                'features' => json_encode(['attendance', 'gradebook', 'quizzes', 'reports', 'custom_domain']),
                'is_active' => true,
            ],
        );

        if (! app()->environment(['local', 'testing'])) {
            $this->command?->info('Central subscription plans seeded. Create the first superadmin with appleedu:superadmin:create.');

            return;
        }

        DB::table('landlord_users')->updateOrInsert(
            ['email' => 'superadmin@appleedu.id'],
            [
                'name' => 'Super Admin appleEdu',
                'password' => bcrypt('appleedu123'),
                'role' => 'superadmin',
            ],
        );

        $this->command?->info('Central SaaS plans seeded.');
    }
}
