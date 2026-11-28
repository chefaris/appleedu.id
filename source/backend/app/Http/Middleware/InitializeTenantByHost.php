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
        if ($this->isCentralDomain($request)) {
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

    private function runInTenantContext(Request $request, Closure $next)
    {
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
