<?php

namespace App\Services;

use App\Models\School;
use App\Models\TenantSubscription;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class TenantQuotaService
{
    public function assertCanAddStudent(int $schoolId): void
    {
        if (! tenancy()->initialized && app()->environment(['local', 'testing'])) {
            return;
        }

        $subscription = TenantSubscription::query()
            ->with('plan')
            ->where('tenant_id', tenant()->id)
            ->latest('id')
            ->first();
        $limit = (int) ($subscription?->plan?->max_students ?? 0);

        if ($limit < 1) {
            throw ValidationException::withMessages([
                'students' => ['Paket sekolah tidak memiliki kuota siswa yang valid.'],
            ]);
        }

        School::query()->whereKey($schoolId)->lockForUpdate()->firstOrFail();
        $used = User::query()->where('role', 'student')->count();
        if ($used >= $limit) {
            throw ValidationException::withMessages([
                'students' => ["Kuota siswa pada paket sekolah telah tercapai ({$used}/{$limit})."],
            ]);
        }
    }
}
