<?php

declare(strict_types=1);

use Stancl\Tenancy\Bootstrappers\CacheTenancyBootstrapper;
use Stancl\Tenancy\Bootstrappers\DatabaseTenancyBootstrapper;
use Stancl\Tenancy\Bootstrappers\FilesystemTenancyBootstrapper;
use Stancl\Tenancy\Bootstrappers\QueueTenancyBootstrapper;
use App\Models\Domain;
use App\Models\Tenant;
use Stancl\Tenancy\UUIDGenerator;

return [
    'tenant_model' => Tenant::class,
    'id_generator' => UUIDGenerator::class,
    'domain_model' => Domain::class,
    'root_domain' => env('TENANCY_ROOT_DOMAIN', 'appleedu.id'),

    'central_domains' => array_values(array_filter(array_map(
        'trim',
        explode(',', env(
            'TENANCY_CENTRAL_DOMAINS',
            '127.0.0.1,localhost,admin.localhost,appleedu.id,lms.appleedu.id,hub.appleedu.id,admin.appleedu.id',
        )),
    ))),

    'bootstrappers' => [
        DatabaseTenancyBootstrapper::class,
        CacheTenancyBootstrapper::class,
        FilesystemTenancyBootstrapper::class,
        QueueTenancyBootstrapper::class,
    ],

    'database' => [
        'central_connection' => env('TENANCY_CENTRAL_CONNECTION', env('DB_CONNECTION', 'central')),
        'template_tenant_connection' => env('TENANCY_TEMPLATE_CONNECTION') ?: null,
        'prefix' => env('TENANCY_DB_PREFIX', 'appleedu_tenant_'),
        'suffix' => '',
        'managers' => [
            'sqlite' => Stancl\Tenancy\TenantDatabaseManagers\SQLiteDatabaseManager::class,
            'mysql' => Stancl\Tenancy\TenantDatabaseManagers\MySQLDatabaseManager::class,
            'mariadb' => Stancl\Tenancy\TenantDatabaseManagers\MySQLDatabaseManager::class,
            'pgsql' => Stancl\Tenancy\TenantDatabaseManagers\PostgreSQLDatabaseManager::class,
        ],
    ],

    'cache' => [
        'tag_base' => 'tenant',
    ],

    'filesystem' => [
        'suffix_base' => 'tenants/',
        'disks' => ['local', 'public'],
        'root_override' => [
            'local' => '%storage_path%/app/tenants/%tenant%',
            'public' => '%storage_path%/app/tenants/%tenant%/public',
        ],
        'suffix_storage_path' => false,
        'asset_helper_tenancy' => true,
    ],

    'features' => [],

    'routes' => true,

    'migration_parameters' => [
        '--force' => true,
        '--path' => [database_path('migrations/tenant')],
        '--realpath' => true,
    ],

    'seeder_parameters' => [
        '--class' => 'Database\\Seeders\\TenantProvisioningSeeder',
    ],
];
