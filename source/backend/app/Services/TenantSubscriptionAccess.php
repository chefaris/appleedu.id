<?php

namespace App\Services;

use App\Models\Tenant;
use App\Models\TenantSubscription;

class TenantSubscriptionAccess
{
    public function current(): array
    {
        $tenant = tenant();
        if (! $tenant instanceof Tenant) {
            return ['status' => 'unresolved', 'plan' => null, 'subscription' => null];
        }

        $subscription = TenantSubscription::query()
            ->with('plan')
            ->where('tenant_id', $tenant->id)
            ->latest('id')
            ->first();

        $status = match ($tenant->status) {
            'suspended', 'terminated', 'provisioning', 'failed' => $tenant->status,
            'expired' => 'expired',
            default => $this->subscriptionStatus($tenant, $subscription),
        };

        return [
            'status' => $status,
            'tenant' => $tenant,
            'subscription' => $subscription,
            'plan' => $subscription?->plan,
        ];
    }

    private function subscriptionStatus(Tenant $tenant, ?TenantSubscription $subscription): string
    {
        if (! $subscription || ! $subscription->is_active) {
            return 'expired';
        }

        if ($subscription->starts_at?->isFuture()) {
            return 'expired';
        }

        if ($subscription->ends_at?->isPast()) {
            if ($subscription->grace_period_ends_at?->isFuture()) {
                return 'grace_period';
            }

            return 'expired';
        }

        if ($tenant->status === 'grace_period') {
            return $subscription->grace_period_ends_at?->isFuture()
                ? 'grace_period'
                : 'expired';
        }

        return $tenant->status === 'trial' ? 'trial' : 'active';
    }
}
