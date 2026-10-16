<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Services\LegacyTenantDataImporter;
use Illuminate\Console\Command;
use RuntimeException;

class ImportLegacyTenantData extends Command
{
    protected $signature = 'tenants:import-legacy
        {tenant : Tenant identifier to receive the legacy school data}
        {--source= : Source database connection (defaults to the central connection)}
        {--dry-run : Show matching source tables and row counts without changing data}
        {--force : Skip the confirmation prompt}';

    protected $description = 'Import the legacy single-school database into one isolated tenant database';

    public function handle(LegacyTenantDataImporter $importer): int
    {
        $tenant = Tenant::query()->find($this->argument('tenant'));
        if (! $tenant) {
            $this->error('Tenant tidak ditemukan.');

            return self::FAILURE;
        }

        $sourceConnection = $this->option('source')
            ?: config('tenancy.database.central_connection');

        if (! is_string($sourceConnection) || ! config("database.connections.{$sourceConnection}")) {
            $this->error('Koneksi database sumber tidak terkonfigurasi.');

            return self::FAILURE;
        }

        try {
            if ($this->option('dry-run')) {
                $summary = $importer->preview($tenant, $sourceConnection);
                $this->line('Pratinjau impor legacy (tidak ada perubahan data):');
            } else {
                $preview = $importer->preview($tenant, $sourceConnection);
                if (! $this->option('force') && ! $this->confirm(sprintf(
                    'Impor akan mereset %d tabel operasional tenant [%s], menyalin data tabel yang cocok dari [%s], dan mempertahankan akun admin tenant. Tabel tanpa sumber yang cocok akan kosong. Pastikan backup sudah tersedia. Lanjutkan?',
                    $preview['tables_cleared'],
                    $tenant->id,
                    $sourceConnection,
                ))) {
                    $this->info('Impor dibatalkan tanpa perubahan data.');

                    return self::SUCCESS;
                }

                $summary = $importer->import($tenant, $sourceConnection);
                $this->info('Impor legacy tenant berhasil.');
            }
        } catch (RuntimeException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->table(
            ['Tabel', 'Jumlah baris'],
            collect($summary['tables'])
                ->map(fn (int $count, string $table) => [$table, $count])
                ->values()
                ->all(),
        );
        $this->line('Tenant: '.$summary['tenant']);
        $this->line('Tabel tenant yang direset: '.$summary['tables_cleared']);
        $this->line('Total baris: '.$summary['total_rows']);

        if (! $this->option('dry-run')) {
            $this->line('Siswa: '.$summary['students']);
            $this->line('Guru: '.$summary['teachers']);
        }

        return self::SUCCESS;
    }
}
