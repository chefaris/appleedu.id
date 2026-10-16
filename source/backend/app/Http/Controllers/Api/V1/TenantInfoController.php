<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\TenantSubscriptionAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TenantInfoController extends Controller
{
    public function index(Request $request, TenantSubscriptionAccess $subscriptionAccess): JsonResponse
    {
        $host = strtolower($request->getHost() ?: 'localhost');
        $isLandlord = in_array($host, config('tenancy.central_domains', []), true);

        $payload = [
            'id' => 'landlord',
            'name' => 'appleEdu Hub',
            'school_name' => 'appleEdu Hub',
            'slug' => 'hub',
            'domain' => $host,
            'logo' => null,
            'status' => 'active',
            'is_landlord' => $isLandlord,
            'features' => [
                'multi_tenant',
                'billing',
                'monitoring',
                'multi_school_admin',
            ],
            'license' => [
                'status' => 'active',
                'grace_period' => false,
            ],
        ];

        if (! $isLandlord) {
            $tenant = tenant();

            if ($tenant) {
                $access = $subscriptionAccess->current();
                $payload = [
                    'id' => $tenant->getTenantKey(),
                    'name' => $tenant->name ?? 'Pratama Kreatif Mandiri',
                    'school_name' => $tenant->name ?? 'Pratama Kreatif Mandiri',
                    'slug' => $tenant->id ?? 'pratama',
                    'domain' => $host,
                    'logo' => $tenant->logo ?? null,
                    'status' => $access['status'],
                    'is_landlord' => false,
                    'features' => $tenant->settings['features'] ?? ['attendance', 'courses', 'gradebook', 'quizzes'],
                    'license' => [
                        'status' => $access['status'],
                        'grace_period' => $access['status'] === 'grace_period',
                        'ends_at' => $access['subscription']?->ends_at?->toDateString(),
                        'grace_period_ends_at' => $access['subscription']?->grace_period_ends_at?->toDateString(),
                    ],
                ];
            } else {
                return response()->json([
                    'message' => 'Tenant tidak terdaftar.',
                ], 404);
            }
        }

        return response()->json(['data' => $payload], 200);
    }

}
