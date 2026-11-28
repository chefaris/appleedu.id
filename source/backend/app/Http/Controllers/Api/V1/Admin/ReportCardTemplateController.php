<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\School;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ReportCardTemplateController extends Controller
{
    private function getDefaults(Request $request): array
    {
        $school = School::where('id', $request->user()->school_id)->first();
        $schoolName = $school?->name ?? 'SMK PRATAMA KREATIF MANDIRI';
        $schoolNpsn = $school?->npsn ?? '20262027';
        $schoolAddress = $school?->address ?? 'Jl. Raya Pendidikan No. 45, Jakarta • Telp: (021) 7890123 • Email: info@pratama.sch.id';

        return [
            'institution_header' => 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA • DINAS PENDIDIKAN',
            'school_name' => $schoolName,
            'school_subtext' => "Kurikulum Merdeka • Terakreditasi A • NPSN: {$schoolNpsn}",
            'school_address' => $schoolAddress,
            'report_title' => 'LAPORAN HASIL EVALUASI BELAJAR SISWA (RAPOR AKADEMIK)',
            'curriculum_name' => 'Kurikulum Merdeka',
            'report_city' => 'Jakarta',
            'report_date' => '',
            'principal_name' => 'Dr. H. Ahmad Pratama, M.Pd.',
            'principal_nip' => '19710315 199802 1 002',
            'curriculum_director_name' => 'Dra. Hj. Siti Nurhaliza, M.Pd.',
            'curriculum_director_nip' => '19780512 200312 2 004',
            'passing_grade_standard' => 75,
            'show_kkm' => true,
            'show_predicate' => true,
            'show_competency' => true,
            'show_attendance' => true,
            'show_qr_validation' => true,
            'watermark_text' => 'Dokumen resmi diterbitkan melalui portal appleEdu Academic Management System.',
            'logo_url' => null,
            'preset' => 'merdeka',
        ];
    }

    private function getStoragePath(Request $request): string
    {
        $schoolId = $request->user()?->school_id ?? 1;
        return "report_card_templates/school_{$schoolId}.json";
    }

    public function show(Request $request): JsonResponse
    {
        $defaults = $this->getDefaults($request);
        $path = $this->getStoragePath($request);

        $saved = [];
        if (Storage::disk('local')->exists($path)) {
            $raw = Storage::disk('local')->get($path);
            $saved = json_decode($raw, true) ?: [];
        }

        $config = array_merge($defaults, $saved);

        return response()->json(['data' => $config]);
    }

    public function update(Request $request): JsonResponse
    {
        $defaults = $this->getDefaults($request);

        $validated = $request->validate([
            'institution_header' => 'nullable|string|max:255',
            'school_name' => 'required|string|max:255',
            'school_subtext' => 'nullable|string|max:255',
            'school_address' => 'nullable|string|max:500',
            'report_title' => 'required|string|max:255',
            'curriculum_name' => 'nullable|string|max:100',
            'report_city' => 'nullable|string|max:100',
            'report_date' => 'nullable|string|max:100',
            'principal_name' => 'nullable|string|max:150',
            'principal_nip' => 'nullable|string|max:100',
            'curriculum_director_name' => 'nullable|string|max:150',
            'curriculum_director_nip' => 'nullable|string|max:100',
            'passing_grade_standard' => 'nullable|numeric|min:0|max:100',
            'show_kkm' => 'nullable|boolean',
            'show_predicate' => 'nullable|boolean',
            'show_competency' => 'nullable|boolean',
            'show_attendance' => 'nullable|boolean',
            'show_qr_validation' => 'nullable|boolean',
            'watermark_text' => 'nullable|string|max:255',
            'logo_url' => 'nullable|string',
            'preset' => 'nullable|string|in:merdeka,vokasi,ringkas',
        ]);

        $payload = array_merge($defaults, $validated);

        $path = $this->getStoragePath($request);
        Storage::disk('local')->put($path, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

        return response()->json([
            'message' => 'Format blangko rapor berhasil disimpan dan diterapkan.',
            'data' => $payload,
        ]);
    }
}
