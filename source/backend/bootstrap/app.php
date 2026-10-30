<?php

use App\Http\Middleware\EnforceSubscriptionQuota;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\EnforcePortalHostBoundary;
use App\Http\Middleware\InitializeTenantByHost;
use App\Http\Middleware\RequireTenantContext;
use App\Http\Middleware\TrackTenantUsage;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');
        $middleware->prepend(InitializeTenantByHost::class);
        $middleware->append(EnforcePortalHostBoundary::class);

        $middleware->statefulApi();
        $middleware->validateCsrfTokens(except: ['api/*']);

        $middleware->alias([
            'role' => EnsureUserHasRole::class,
            'track_tenant_usage' => TrackTenantUsage::class,
            'enforce_subscription_quota' => EnforceSubscriptionQuota::class,
            'tenant.or.central' => InitializeTenantByHost::class,
            'tenant.required' => RequireTenantContext::class,
        ]);

        $middleware->prependToPriorityList(
            \Illuminate\Auth\Middleware\Authenticate::class,
            RequireTenantContext::class,
        );
        $middleware->prependToPriorityList(
            \Illuminate\Auth\Middleware\Authenticate::class,
            InitializeTenantByHost::class,
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(function (\Illuminate\Http\Request $request, \Throwable $e) {
            if ($request->is('api/*')) {
                return true;
            }
            return $request->expectsJson();
        });
    })->create();
