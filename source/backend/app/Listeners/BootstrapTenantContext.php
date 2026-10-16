<?php

namespace App\Listeners;

use Illuminate\Support\Facades\Log;
use Stancl\Tenancy\Events\BootstrappingTenancy;
use Stancl\Tenancy\Events\TenancyBootstrapped;
use Stancl\Tenancy\Events\TenancyInitialized;
use Throwable;

class BootstrapTenantContext
{
    public function handle(TenancyInitialized $event): void
    {
        event(new BootstrappingTenancy($event->tenancy));
        $bootstrapped = [];

        try {
            foreach ($event->tenancy->getBootstrappers() as $bootstrapper) {
                $bootstrapped[] = $bootstrapper;
                $bootstrapper->bootstrap($event->tenancy->tenant);
            }
        } catch (Throwable $exception) {
            foreach (array_reverse($bootstrapped) as $bootstrapper) {
                try {
                    $bootstrapper->revert();
                } catch (Throwable $revertException) {
                    Log::critical('A tenancy bootstrapper could not revert after initialization failed.', [
                        'tenant_id' => $event->tenancy->tenant->getTenantKey(),
                        'bootstrapper' => $bootstrapper::class,
                        'exception' => $revertException,
                    ]);
                }
            }

            $event->tenancy->initialized = false;
            $event->tenancy->tenant = null;

            throw $exception;
        }

        event(new TenancyBootstrapped($event->tenancy));
    }
}
