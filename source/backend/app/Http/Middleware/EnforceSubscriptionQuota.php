<?php

namespace App\Http\Middleware;

use App\Models\QuizAttempt;
use App\Models\School;
use App\Models\Tenant;
use App\Services\TenantSubscriptionAccess;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class EnforceSubscriptionQuota
{
    public function handle(Request $request, Closure $next, ?string $quota = null)
    {
        if (! tenancy()->initialized) {
            return $next($request);
        }

        $access = app(TenantSubscriptionAccess::class)->current();
        $status = $access['status'];

        if (in_array($status, ['suspended', 'terminated', 'provisioning', 'failed'], true)) {
            return response()->json([
                'message' => $status === 'suspended'
                    ? 'Layanan sekolah sedang ditangguhkan. Hubungi superadmin atau billing appleEdu.'
                    : 'Layanan sekolah belum tersedia. Hubungi superadmin appleEdu.',
                'subscription_status' => $status,
            ], $status === 'suspended' ? 402 : 423);
        }

        if ($status === 'expired' && ! $this->isReadOnlyException($request)) {
            if (! in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true)) {
                return response()->json([
                    'message' => 'Langganan sekolah telah berakhir. Perpanjang untuk melanjutkan perubahan data.',
                    'subscription_status' => 'expired',
                ], 402);
            }
        }

        if ($status === 'expired' && $quota === 'cbt') {
            return response()->json([
                'message' => 'Langganan sekolah telah berakhir. Ujian baru tidak dapat dimulai.',
                'subscription_status' => 'expired',
            ], 402);
        }

        if ($quota === 'cbt') {
            return $this->withCbtQuotaLock($request, $next, $access);
        }

        if ($request->allFiles() !== []) {
            return $this->withStorageQuotaLock($request, $next, $access);
        }

        $response = $next($request);
        if ($status === 'grace_period') {
            $response->headers->set('X-Subscription-Warning', 'grace_period');
        }

        return $response;
    }

    private function withCbtQuotaLock(Request $request, Closure $next, array $access)
    {
        $limit = (int) ($access['plan']?->max_concurrent_cbt ?? 0);
        $schoolId = $request->user()?->school_id;
        if ($limit < 1 || ! $schoolId) {
            return response()->json(['message' => 'Paket sekolah tidak memiliki kuota CBT yang valid.'], 403);
        }

        return DB::transaction(function () use ($request, $next, $limit, $schoolId) {
            School::query()->whereKey($schoolId)->lockForUpdate()->firstOrFail();
            $activeSessions = QuizAttempt::query()
                ->where('status', 'in_progress')
                ->where('expires_at', '>', now())
                ->count();

            if ($activeSessions >= $limit) {
                return response()->json([
                    'message' => 'Kuota sesi CBT bersamaan pada paket sekolah telah tercapai.',
                    'quota' => ['limit' => $limit, 'used' => $activeSessions],
                ], 422);
            }

            return $next($request);
        });
    }

    private function withStorageQuotaLock(Request $request, Closure $next, array $access)
    {
        $limitGb = (int) ($access['plan']?->max_storage_gb ?? 0);
        if ($limitGb < 1) {
            return response()->json(['message' => 'Paket sekolah tidak memiliki kuota penyimpanan yang valid.'], 403);
        }

        $central = config('tenancy.database.central_connection');

        return DB::connection($central)->transaction(function () use ($request, $next, $limitGb) {
            $tenant = Tenant::query()->whereKey(tenant()->id)->lockForUpdate()->firstOrFail();
            $usedBytes = collect(Storage::disk('public')->allFiles())
                ->sum(fn (string $path) => Storage::disk('public')->size($path));
            $uploadBytes = collect($request->allFiles())
                ->flatten()
                ->sum(fn ($file) => $file->getSize());
            $limitBytes = $limitGb * 1024 * 1024 * 1024;

            if ($usedBytes + $uploadBytes > $limitBytes) {
                return response()->json([
                    'message' => 'Kuota penyimpanan sekolah tidak mencukupi untuk upload ini.',
                    'quota' => [
                        'limit_bytes' => $limitBytes,
                        'used_bytes' => $usedBytes,
                        'requested_bytes' => $uploadBytes,
                    ],
                ], 413);
            }

            return $next($request);
        });
    }

    private function isReadOnlyException(Request $request): bool
    {
        return preg_match('#^api/v1/quiz-attempts/\d+/(answer|submit)$#', $request->path()) === 1;
    }
}
