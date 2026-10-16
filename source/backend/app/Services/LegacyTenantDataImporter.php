<?php

namespace App\Services;

use App\Models\Tenant;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class LegacyTenantDataImporter
{
    private const EXCLUDED_TABLES = [
        'cache',
        'cache_locks',
        'failed_jobs',
        'job_batches',
        'jobs',
        'migrations',
        'password_reset_tokens',
        'personal_access_tokens',
        'sessions',
        'tenant_settings',
        'sqlite_sequence',
        'sqlite_stat1',
        'domains',
        'landlord_users',
        'subscription_plans',
        'tenant_subscriptions',
        'tenant_usage_metrics',
        'tenants',
    ];

    public function preview(Tenant $tenant, string $sourceConnection): array
    {
        $source = DB::connection($sourceConnection);
        return $tenant->run(function () use ($tenant, $source, $sourceConnection) {
            $destination = DB::connection('tenant');
            $tables = $this->sharedTables($source, $destination);
            $this->assertNoUnmappedLegacyData($source, $destination);
            $this->assertLegacySchoolTables($source, $tables);
            $this->assertCompatibleColumns($source, $destination, $tables);

            $rows = [];
            foreach ($tables as $table) {
                $rows[$table] = $source->table($table)->count();
            }

            return [
                'tenant' => $tenant->id,
                'source_connection' => $sourceConnection,
                'tables' => $rows,
                'tables_cleared' => count($this->tenantDataTables($destination)),
                'total_rows' => array_sum($rows),
            ];
        });
    }

    public function import(Tenant $tenant, string $sourceConnection): array
    {
        $source = DB::connection($sourceConnection);
        $summary = $tenant->run(function () use ($tenant, $source, $sourceConnection) {
            $destination = DB::connection('tenant');
            $sharedTables = $this->sharedTables($source, $destination);
            $tables = $this->tenantDataTables($destination);
            $this->assertNoUnmappedLegacyData($source, $destination);
            $this->assertLegacySchoolTables($source, $sharedTables);
            $this->assertCompatibleColumns($source, $destination, $sharedTables);
            $orderedTables = $this->orderByForeignKeys($destination, $tables);
            $tablesToImport = array_values(array_intersect($orderedTables, $sharedTables));

            $tenantSettings = $tenant->settings ?? [];
            $initialAdminEmail = mb_strtolower((string) data_get($tenantSettings, 'initial_admin.email'));
            $initialAdmin = $initialAdminEmail !== ''
                ? $destination->table('users')->whereRaw('LOWER(email) = ?', [$initialAdminEmail])->first()
                : null;

            if (! $initialAdmin) {
                $initialAdmin = $destination->table('users')->where('role', 'admin')->first();
            }

            if (! $initialAdmin) {
                $initialAdmin = $source->table('users')
                    ->whereIn(DB::raw('LOWER(TRIM(role))'), ['admin', 'super_admin', 'superadmin', 'super-admin'])
                    ->orderBy('id')
                    ->first();
            }

            if (! $initialAdmin) {
                throw new RuntimeException('Database tenant maupun sumber tidak memiliki akun admin yang dapat dipertahankan.');
            }

            $importedCounts = [];
            $destination->transaction(function () use (
                $source,
                $destination,
                $orderedTables,
                $tablesToImport,
                $tenant,
                $initialAdmin,
                &$importedCounts,
            ) {
                foreach (array_reverse($orderedTables) as $table) {
                    $destination->table($table)->delete();
                }

                foreach ($tablesToImport as $table) {
                    $importedCounts[$table] = $this->copyTable($source, $destination, $table);
                }

                $schoolId = $destination->table('schools')->value('id');
                if (! $schoolId) {
                    throw new RuntimeException('Database lama tidak memiliki data sekolah untuk tenant tujuan.');
                }
                $destination->table('users')->whereNull('school_id')->update(['school_id' => $schoolId]);

                $admin = (array) $initialAdmin;
                unset($admin['id']);
                $admin['school_id'] = $schoolId;

                $existingAdmin = $destination->table('users')
                    ->whereRaw('LOWER(email) = ?', [mb_strtolower((string) $admin['email'])])
                    ->first();

                if ($existingAdmin) {
                    $destination->table('users')->where('id', $existingAdmin->id)->update([
                        'password' => $admin['password'],
                        'role' => 'admin',
                        'status' => 'active',
                    ]);
                } else {
                    $admin['username'] = $this->uniqueAdminUsername(
                        $destination,
                        (string) ($admin['username'] ?? 'admin'),
                        $tenant->id,
                    );
                    $admin['id'] = ((int) $destination->table('users')->max('id')) + 1;
                    $destination->table('users')->insert($admin);
                }

                $this->resetIdSequences($destination, $orderedTables);
            });

            return [
                'tenant' => $tenant->id,
                'source_connection' => $sourceConnection,
                'tables' => $importedCounts,
                'tables_cleared' => count($orderedTables),
                'total_rows' => array_sum($importedCounts),
                'students' => $destination->table('users')->where('role', 'student')->count(),
                'teachers' => $destination->table('users')->where('role', 'teacher')->count(),
            ];
        });

        return $summary;
    }

    private function sharedTables(Connection $source, Connection $destination): array
    {
        $sourceTables = $this->tableNames($source);
        $destinationTables = $this->tableNames($destination);

        return array_values(array_intersect($this->tenantDataTables($destination), $sourceTables));
    }

    private function tenantDataTables(Connection $destination): array
    {
        return array_values(array_diff(
            $this->tableNames($destination),
            self::EXCLUDED_TABLES,
        ));
    }

    private function tableNames(Connection $connection): array
    {
        $driver = $connection->getDriverName();
        $connectionConfig = config("database.connections.{$connection->getName()}", []);
        $expectedSchema = match ($driver) {
            'mysql', 'mariadb' => $connection->getDatabaseName(),
            'pgsql' => trim(explode(',', (string) ($connectionConfig['search_path'] ?? 'public'))[0]),
            default => null,
        };

        $tables = [];
        foreach ($connection->getSchemaBuilder()->getTableListing() as $listedTable) {
            if (str_contains($listedTable, '.')) {
                [$schema, $table] = explode('.', $listedTable, 2);
                if ($expectedSchema !== null && trim($schema, '`"') !== trim($expectedSchema, '`"')) {
                    continue;
                }
                $listedTable = $table;
            }

            $tables[] = trim($listedTable, '`"');
        }

        return array_values(array_unique($tables));
    }

    private function assertNoUnmappedLegacyData(Connection $source, Connection $destination): void
    {
        $tenantTables = array_fill_keys($this->tenantDataTables($destination), true);
        $sourceTables = $this->tableNames($source);
        $unmapped = array_values(array_filter(
            array_diff($sourceTables, self::EXCLUDED_TABLES),
            fn (string $table) => ! isset($tenantTables[$table])
                && $source->table($table)->exists(),
        ));

        if ($unmapped !== []) {
            throw new RuntimeException(sprintf(
                'Database sumber memiliki tabel berisi data yang tidak tersedia pada skema tenant: %s. Jalankan migrasi tenant atau tinjau tabel tersebut sebelum impor.',
                implode(', ', $unmapped),
            ));
        }
    }

    private function assertLegacySchoolTables(Connection $source, array $tables): void
    {
        if (! in_array('schools', $tables, true) || ! in_array('users', $tables, true)) {
            throw new RuntimeException('Database sumber harus memiliki tabel schools dan users yang cocok dengan skema tenant.');
        }

        if ($source->table('schools')->count() !== 1) {
            throw new RuntimeException('Impor otomatis hanya aman jika database lama berisi tepat satu sekolah.');
        }
    }

    private function assertCompatibleColumns(Connection $source, Connection $destination, array $tables): void
    {
        foreach ($tables as $table) {
            $sourceColumns = $source->getSchemaBuilder()->getColumnListing($table);
            $destinationColumns = $destination->getSchemaBuilder()->getColumnListing($table);
            $unsupportedColumns = array_diff($sourceColumns, $destinationColumns);

            if ($unsupportedColumns !== []) {
                throw new RuntimeException(sprintf(
                    'Skema tabel [%s] pada tenant belum mendukung kolom sumber: %s. Jalankan tenants:migrate terlebih dahulu.',
                    $table,
                    implode(', ', $unsupportedColumns),
                ));
            }
        }
    }

    private function orderByForeignKeys(Connection $connection, array $tables): array
    {
        $selected = array_fill_keys($tables, true);
        $dependencies = array_fill_keys($tables, []);

        foreach ($tables as $table) {
            foreach ($connection->getSchemaBuilder()->getForeignKeys($table) as $foreignKey) {
                $parent = $foreignKey['foreign_table'] ?? null;
                if (is_string($parent) && str_contains($parent, '.')) {
                    $parent = substr($parent, strrpos($parent, '.') + 1);
                }

                if ($parent && isset($selected[$parent]) && $parent !== $table) {
                    $dependencies[$table][$parent] = true;
                }
            }
        }

        $ordered = [];
        while (count($ordered) < count($tables)) {
            $ready = array_values(array_filter(
                $tables,
                fn (string $table) => ! in_array($table, $ordered, true)
                    && array_diff(array_keys($dependencies[$table]), $ordered) === [],
            ));

            if ($ready === []) {
                throw new RuntimeException('Relasi foreign key antar tabel sumber membentuk siklus; impor dibatalkan tanpa mengubah data.');
            }

            array_push($ordered, ...$ready);
        }

        return $ordered;
    }

    private function copyTable(Connection $source, Connection $destination, string $table): int
    {
        $count = 0;
        $batch = [];
        $selfReferences = collect($destination->getSchemaBuilder()->getForeignKeys($table))
            ->filter(fn (array $foreignKey) => $this->baseTableName($foreignKey['foreign_table'] ?? '') === $table)
            ->values()
            ->all();
        $pending = [];

        foreach ($source->table($table)->cursor() as $row) {
            $record = (array) $row;

            if ($table === 'users' && isset($record['role'])) {
                $record['role'] = $this->normalizeRole((string) $record['role']);
            }

            if ($selfReferences !== [] && ! $this->selfReferencesExist($destination, $table, $record, $selfReferences)) {
                $pending[] = $record;
                continue;
            }

            $batch[] = $record;
            if (count($batch) === 250) {
                $destination->table($table)->insert($batch);
                $count += count($batch);
                $batch = [];
            }
        }

        if ($batch !== []) {
            $destination->table($table)->insert($batch);
            $count += count($batch);
        }

        while ($pending !== []) {
            $unresolved = [];
            $progress = false;

            foreach ($pending as $record) {
                if ($this->selfReferencesExist($destination, $table, $record, $selfReferences)) {
                    $destination->table($table)->insert($record);
                    $count++;
                    $progress = true;
                } else {
                    $unresolved[] = $record;
                }
            }

            if (! $progress) {
                throw new RuntimeException("Tabel [$table] memiliki relasi ke baris diri sendiri yang hilang atau siklik.");
            }

            $pending = $unresolved;
        }

        return $count;
    }

    private function selfReferencesExist(Connection $connection, string $table, array $record, array $foreignKeys): bool
    {
        foreach ($foreignKeys as $foreignKey) {
            foreach ($foreignKey['columns'] as $index => $column) {
                $value = $record[$column] ?? null;
                if ($value === null) {
                    continue;
                }

                $foreignColumn = $foreignKey['foreign_columns'][$index];
                if (! $connection->table($table)->where($foreignColumn, $value)->exists()) {
                    return false;
                }
            }
        }

        return true;
    }

    private function normalizeRole(string $role): string
    {
        return match (strtolower(trim($role))) {
            'super_admin', 'superadmin', 'super-admin', 'admin' => 'admin',
            'guru', 'teacher' => 'teacher',
            'siswa', 'student' => 'student',
            default => strtolower(trim($role)),
        };
    }

    private function baseTableName(string $table): string
    {
        return str_contains($table, '.') ? substr($table, strrpos($table, '.') + 1) : $table;
    }

    private function uniqueAdminUsername(Connection $connection, string $username, string $tenantId): string
    {
        if (! $connection->table('users')->where('username', $username)->exists()) {
            return $username;
        }

        $base = rtrim(substr($username, 0, 68), '-').'--'.substr(hash('sha256', $tenantId), 0, 8);
        $candidate = $base;
        $suffix = 1;

        while ($connection->table('users')->where('username', $candidate)->exists()) {
            $candidate = substr($base, 0, 75).'-'.$suffix;
            $suffix++;
        }

        return $candidate;
    }

    private function resetIdSequences(Connection $connection, array $tables): void
    {
        if ($connection->getDriverName() !== 'pgsql') {
            return;
        }

        foreach ($tables as $table) {
            if (! in_array('id', $connection->getSchemaBuilder()->getColumnListing($table), true)) {
                continue;
            }

            $sequence = $connection->selectOne(
                "SELECT pg_get_serial_sequence(?, 'id') AS sequence",
                [$table],
            )?->sequence;

            if ($sequence) {
                $wrappedTable = $connection->getQueryGrammar()->wrapTable($table);
                $connection->select(
                    "SELECT setval(?, GREATEST(COALESCE((SELECT MAX(id) FROM {$wrappedTable}), 1), 1), EXISTS (SELECT 1 FROM {$wrappedTable}))",
                    [$sequence],
                );
            }
        }
    }
}
