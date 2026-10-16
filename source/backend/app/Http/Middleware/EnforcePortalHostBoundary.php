<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnforcePortalHostBoundary
{
    public function handle(Request $request, Closure $next)
    {
        if ($request->is('api/v1/superadmin*')
            && ! in_array(strtolower($request->getHost()), config('tenancy.central_domains', []), true)) {
            abort(404);
        }

        return $next($request);
    }
}
