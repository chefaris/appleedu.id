<?php

namespace Tests\Feature;

use App\Http\Middleware\InitializeTenantByHost;
use Illuminate\Foundation\Http\Kernel;
use Tests\TestCase;

class TenantMiddlewareOrderingTest extends TestCase
{
    public function test_tenant_context_is_initialized_before_stateful_sanctum_middleware(): void
    {
        $kernel = app(Kernel::class);
        $middleware = new \ReflectionProperty($kernel, 'middleware');
        $middleware->setAccessible(true);

        $this->assertSame(InitializeTenantByHost::class, $middleware->getValue($kernel)[0]);
    }

    public function test_internal_health_check_does_not_require_a_tenant_domain(): void
    {
        $this->getJson('http://127.0.0.1/api/v1/health')
            ->assertOk()
            ->assertJsonPath('status', 'ok');
    }

}
