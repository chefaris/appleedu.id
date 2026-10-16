<?php

use Illuminate\Support\Str;

return [
    'default' => env('DB_CONNECTION', 'central'),
    'connections' => [
        'sqlite' => ['driver'=>'sqlite','url'=>env('DB_URL'),'database'=>env('DB_DATABASE', database_path('database.sqlite')),'prefix'=>'','foreign_key_constraints'=>env('DB_FOREIGN_KEYS', true),'busy_timeout'=>null,'journal_mode'=>null,'synchronous'=>null],
        'mysql' => [
            'driver'=>'mysql','url'=>env('DB_URL'),'host'=>env('DB_HOST','127.0.0.1'),'port'=>env('DB_PORT','3306'),
            'database'=>env('DB_DATABASE','appleedu'),'username'=>env('DB_USERNAME','root'),'password'=>env('DB_PASSWORD',''),
            'unix_socket'=>env('DB_SOCKET',''),'charset'=>env('DB_CHARSET','utf8mb4'),'collation'=>env('DB_COLLATION','utf8mb4_unicode_ci'),
            'prefix'=>'','prefix_indexes'=>true,'strict'=>true,'engine'=>null,
            'options'=>extension_loaded('pdo_mysql') ? array_filter([PDO::ATTR_EMULATE_PREPARES=>false]) : [],
        ],
        'central' => [
            'driver' => env('CENTRAL_DB_CONNECTION') ?: env('DB_CONNECTION', 'pgsql'),
            'url' => env('DB_URL'),
            'host' => env('DB_HOST', '127.0.0.1'),
            'port' => env('DB_PORT', '5432'),
            'database' => env('DB_DATABASE', 'appleedu_central'),
            'username' => env('DB_USERNAME', 'appleedu'),
            'password' => env('DB_PASSWORD', ''),
            'charset' => env('DB_CHARSET', 'utf8'),
            'prefix' => '',
            'prefix_indexes' => true,
            'search_path' => 'public',
            'sslmode' => env('DB_SSLMODE', 'prefer'),
        ],
        'tenant' => [
            'driver' => env('TENANT_DB_CONNECTION') ?: (env('CENTRAL_DB_CONNECTION') ?: env('DB_CONNECTION', 'pgsql')),
            'url' => env('TENANT_DB_URL'),
            'host' => env('TENANT_DB_HOST', env('DB_HOST', '127.0.0.1')),
            'port' => env('TENANT_DB_PORT', env('DB_PORT', '5432')),
            'database' => env('TENANT_DB_DATABASE', env('DB_DATABASE', 'appleedu_tenant_template')),
            'username' => env('TENANT_DB_USERNAME', env('DB_USERNAME', 'appleedu')),
            'password' => env('TENANT_DB_PASSWORD', env('DB_PASSWORD', '')),
            'charset' => env('TENANT_DB_CHARSET', env('DB_CHARSET', 'utf8')),
            'prefix' => '',
            'prefix_indexes' => true,
            'search_path' => 'public',
            'sslmode' => env('TENANT_DB_SSLMODE', env('DB_SSLMODE', 'prefer')),
        ],
        'pgsql' => [
            'driver'=>'pgsql','url'=>env('DB_URL'),'host'=>env('DB_HOST','127.0.0.1'),'port'=>env('DB_PORT','5432'),
            'database'=>env('DB_DATABASE','appleedu'),'username'=>env('DB_USERNAME','appleedu'),'password'=>env('DB_PASSWORD',''),
            'charset'=>env('DB_CHARSET','utf8'),'prefix'=>'','prefix_indexes'=>true,'search_path'=>'public','sslmode'=>env('DB_SSLMODE','prefer'),
        ],
    ],
    'migrations' => ['table'=>'migrations','update_date_on_publish'=>true],
    'redis' => [
        'client' => env('REDIS_CLIENT', 'phpredis'),
        'options' => ['cluster'=>env('REDIS_CLUSTER','redis'),'prefix'=>env('REDIS_PREFIX', Str::slug((string) env('APP_NAME','appleEdu')).'-database-')],
        'default' => ['url'=>env('REDIS_URL'),'host'=>env('REDIS_HOST','127.0.0.1'),'username'=>env('REDIS_USERNAME'),'password'=>env('REDIS_PASSWORD'),'port'=>env('REDIS_PORT','6379'),'database'=>env('REDIS_DB','0')],
        'cache' => ['url'=>env('REDIS_URL'),'host'=>env('REDIS_HOST','127.0.0.1'),'username'=>env('REDIS_USERNAME'),'password'=>env('REDIS_PASSWORD'),'port'=>env('REDIS_PORT','6379'),'database'=>env('REDIS_CACHE_DB','1')],
    ],
];
