<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Stancl\Tenancy\Middleware\InitializeTenancyByDomain;

class InitializeTenantByHost
{
    public function handle(Request $request, Closure $next)
    {
        return $this->optional($request, $next);
    }

    public function optional(Request $request, Closure $next)
    {
        if ($this->isCentralDomain($request) || $this->isInternalHealthCheck($request)) {
            return $next($request);
        }

        return $this->runInTenantContext($request, $next);
    }

    public function required(Request $request, Closure $next)
    {
        if ($this->isCentralDomain($request)) {
            if (app()->environment(['local', 'testing'])) {
                return $next($request);
            }

            abort(404, 'A tenant domain is required.');
        }

        return $this->runInTenantContext($request, $next);
    }

    private function isCentralDomain(Request $request): bool
    {
        return in_array(strtolower($request->getHost()), config('tenancy.central_domains', []), true);
    }

    private function isInternalHealthCheck(Request $request): bool
    {
        return $request->is('api/v1/health')
            && in_array($request->getHost(), ['127.0.0.1', '::1', 'localhost'], true);
    }

    private function runInTenantContext(Request $request, Closure $next)
    {
        if (tenancy()->initialized) {
            return $next($request);
        }

        return app(InitializeTenancyByDomain::class)->handle(
            $request,
            function (Request $request) use ($next) {
                try {
                    return $next($request);
                } finally {
                    if (tenancy()->initialized) {
                        tenancy()->end();
                    }
                }
            }
        );
    }
}
