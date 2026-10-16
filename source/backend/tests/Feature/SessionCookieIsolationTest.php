<?php

namespace Tests\Feature;

use Tests\TestCase;

class SessionCookieIsolationTest extends TestCase
{
    public function test_session_cookie_is_host_only_and_uses_a_rotated_name(): void
    {
        $this->assertNull(config('session.domain'));
        $this->assertStringEndsWith('-tenant-session-v2', config('session.cookie'));
    }
}
