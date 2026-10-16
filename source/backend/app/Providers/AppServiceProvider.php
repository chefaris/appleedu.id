<?php

namespace App\Providers;

use App\Listeners\BootstrapTenantContext;
use Illuminate\Database\Migrations\Migrator;
use Illuminate\Support\ServiceProvider;
use Stancl\Tenancy\DatabaseConfig;
use Stancl\Tenancy\Events\TenancyEnded;
use Stancl\Tenancy\Events\TenancyInitialized;
use Stancl\Tenancy\Listeners\RevertToCentralContext;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        DatabaseConfig::generateDatabaseNamesUsing(
            fn () => config('tenancy.database.prefix').Str::lower(Str::random(24))
        );

        $statefulDomains = config('sanctum.stateful', []);
        foreach (array_filter([config('tenancy.root_domain'), 'localhost']) as $domain) {
            $statefulDomains[] = '*.'.$domain;
            $statefulDomains[] = '*.'.$domain.':5173';
        }
        config(['sanctum.stateful' => array_values(array_unique($statefulDomains))]);

        Event::listen(TenancyInitialized::class, BootstrapTenantContext::class);
        Event::listen(TenancyEnded::class, RevertToCentralContext::class);

        if ($this->app->environment('testing')) {
            $this->app->make(Migrator::class)->path(database_path('migrations/tenant'));
        }
    }
}
