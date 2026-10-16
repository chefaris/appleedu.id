<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class TrackTenantUsage
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);

        if (! $request->route()) {
            return $response;
        }

        if (method_exists($response, 'getStatusCode') && $response->getStatusCode() >= 400) {
            return $response;
        }

        $tenantId = tenant()->id ?? 'public';
        $cacheKey = sprintf('tenant-usage:%s:%s', $tenantId, now()->toDateString());
        cache()->increment($cacheKey, 1, 60 * 60 * 24);

        return $response;
    }
}
