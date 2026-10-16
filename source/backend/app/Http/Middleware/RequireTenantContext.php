<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class RequireTenantContext extends InitializeTenantByHost
{
    public function handle(Request $request, Closure $next)
    {
        return $this->required($request, $next);
    }
}
