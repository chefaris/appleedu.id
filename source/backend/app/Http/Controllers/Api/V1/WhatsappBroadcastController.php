<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\School;
use App\Models\StudentProfile;
use App\Models\User;
use App\Models\WhatsappBroadcastLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class WhatsappBroadcastController extends Controller
{
    /**
     * Konfigurasi & template pesan default WhatsApp sekolah.
     */
    public function options(): JsonResponse
    {
        $school = School::first();
        $classGroups = ClassGroup::orderBy('name')->get(['id', 'name', 'grade_level']);

        $templates = [
            [
                'id' => 'attendance_absent',
                'title' => 'Pemberitahuan Ketidakhadiran (Alpa / Sakit)',
                'body' => "Yth. Orang Tua / Wali dari {student_name},\n\nKami menginformasikan bahwa ananda hari ini tercatat {status} pada kegiatan belajar di sekolah {school_name}.\n\nMohon konfirmasi atau hubungi wali kelas jika ananda memerlukan izin sakit/keperluan khusus.\n\nTerima kasih,\nBagian Kesiswaan & Kurikulum {school_name}",
            ],
            [
                'id' => 'assignment_reminder',
                'title' => 'Pengingat Batas Pengumpulan Tugas',
                'body' => "Yth. Orang Tua / Wali dari {student_name},\n\nKami mengingatkan bahwa terdapat tugas belajar '{task_title}' (Mata Pelajaran {subject}) dengan batas waktu {due_date} yang belum terselesaikan di platform appleEdu.\n\nMohon pendampingan agar ananda dapat mengumpulkan tepat waktu.\n\nSalam hormat,\nGuru Pengampu {school_name}",
            ],
            [
                'id' => 'cbt_announcement',
                'title' => 'Informasi Jadwal Ujian CBT',
                'body' => "Pemberitahuan Ujian CBT {school_name}:\n\nYth. Orang Tua & Siswa Kelas {class_name},\n\nPelaksanaan asesmen daring akan dimulai pada {date}. Pastikan perangkat telah siap dan login melalui portal siswa appleEdu.\n\nJaga kejujuran dan integritas belajar!",
            ],
            [
                'id' => 'school_announcement',
                'title' => 'Pengumuman Resmi Sekolah',
                'body' => "Pengumuman Resmi {school_name}:\n\n{custom_message}\n\nDemikian informasi ini disampaikan. Terima kasih atas perhatian dan kerja sama Bapak/Ibu.",
            ],
        ];

        return response()->json([
            'school' => [
                'name' => $school?->name ?? 'appleEdu School',
                'whatsapp_gateway_provider' => $school?->whatsapp_gateway_provider ?? 'manual_direct',
                'has_token' => !empty($school?->whatsapp_gateway_token),
                'whatsapp_gateway_endpoint' => $school?->whatsapp_gateway_endpoint,
                'token_preview' => !empty($school?->whatsapp_gateway_token)
                    ? (strlen($school->whatsapp_gateway_token) > 8
                        ? substr($school->whatsapp_gateway_token, 0, 4) . '••••••••' . substr($school->whatsapp_gateway_token, -4)
                        : '••••••••')
                    : null,
            ],
            'class_groups' => $classGroups,
            'templates' => $templates,
        ]);
    }

    /**
     * Dapatkan daftar target penerima notifikasi WhatsApp berdasarkan filter rombel & kriteria.
     */
    public function recipients(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'class_group_id' => 'required|exists:class_groups,id',
            'filter_type' => 'nullable|in:all,unexcused_attendance,missing_assignment',
            'reference_id' => 'nullable|integer',
        ]);

        $classGroupId = (int) $validated['class_group_id'];
        $filterType = $validated['filter_type'] ?? 'all';
        $referenceId = isset($validated['reference_id']) ? (int) $validated['reference_id'] : null;

        $studentIds = ClassEnrollment::where('class_group_id', $classGroupId)
            ->where('status', 'active')
            ->pluck('student_id');

        $students = User::whereIn('id', $studentIds)
            ->with(['studentProfile'])
            ->get();

        $recipients = [];
        $school = School::first();
        $schoolName = $school?->name ?? 'Sekolah';

        foreach ($students as $student) {
            $profile = $student->studentProfile;
            $rawPhone = $profile?->parent_phone ?: $student->phone;

            // Format nomor telepon standar Indonesia (+62)
            $formattedPhone = $this->formatIndonesianPhone($rawPhone);

            $parentName = $profile?->parent_name ?: "Wali {$student->name}";

            $recipients[] = [
                'student_id' => $student->id,
                'student_name' => $student->name,
                'parent_name' => $parentName,
                'phone' => $rawPhone,
                'formatted_phone' => $formattedPhone,
                'has_valid_phone' => !empty($formattedPhone),
            ];
        }

        return response()->json([
            'class_group_id' => $classGroupId,
            'total_students' => count($recipients),
            'valid_phones_count' => collect($recipients)->where('has_valid_phone', true)->count(),
            'recipients' => $recipients,
        ]);
    }

    /**
     * Kirim atau catat pengiriman notifikasi WhatsApp.
     */
    public function send(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'recipients' => 'required|array|min:1',
            'recipients.*.student_name' => 'required|string',
            'recipients.*.parent_name' => 'nullable|string',
            'recipients.*.phone' => 'required|string',
            'message_type' => 'required|string|in:attendance,assignment_reminder,cbt_announcement,school_announcement,general',
            'message_body' => 'required|string',
            'reference_type' => 'nullable|string',
            'reference_id' => 'nullable|integer',
        ]);

        $school = School::first();
        $isGatewayEnabled = $school && $school->whatsapp_gateway_provider !== 'manual_direct' && !empty($school->whatsapp_gateway_token);

        $results = [];

        foreach ($validated['recipients'] as $rec) {
            $formattedPhone = $this->formatIndonesianPhone($rec['phone']);
            if (!$formattedPhone) {
                continue;
            }

            // Ganti placeholder template
            $body = str_replace(
                ['{student_name}', '{parent_name}', '{school_name}'],
                [$rec['student_name'], $rec['parent_name'] ?? 'Orang Tua', $school?->name ?? 'appleEdu'],
                $validated['message_body']
            );

            // Buat direct wa.me link
            $waLink = "https://wa.me/{$formattedPhone}?text=" . rawurlencode($body);

            $status = 'sent';
            $deliveryMode = 'direct_link';

            // Jika gateway pihak ketiga diaktifkan
            if ($isGatewayEnabled) {
                $deliveryMode = 'gateway_api';
                $dispatched = $this->dispatchViaGateway($school, $formattedPhone, $body);
                $status = $dispatched ? 'sent' : 'failed';
            }

            // Simpan log pengiriman
            $log = WhatsappBroadcastLog::create([
                'sender_id' => $user->id,
                'recipient_name' => $rec['parent_name'] ?: "Wali {$rec['student_name']}",
                'recipient_phone' => $formattedPhone,
                'recipient_role' => 'parent',
                'message_type' => $validated['message_type'],
                'message_body' => $body,
                'delivery_mode' => $deliveryMode,
                'status' => $status,
                'reference_type' => $validated['reference_type'] ?? null,
                'reference_id' => $validated['reference_id'] ?? null,
            ]);

            $results[] = [
                'log_id' => $log->id,
                'student_name' => $rec['student_name'],
                'recipient_phone' => $formattedPhone,
                'status' => $status,
                'wa_link' => $waLink,
            ];
        }

        return response()->json([
            'message' => 'Notifikasi WhatsApp berhasil diproses.',
            'total_processed' => count($results),
            'delivery_mode' => $isGatewayEnabled ? 'gateway_api' : 'direct_link',
            'results' => $results,
        ]);
    }

    /**
     * Riwayat log pesan broadcast WhatsApp.
     */
    public function logs(Request $request): JsonResponse
    {
        $logs = WhatsappBroadcastLog::with('sender:id,name,role')
            ->latest()
            ->take(50)
            ->get()
            ->map(fn($log) => [
                'id' => $log->id,
                'sender_name' => $log->sender?->name ?? 'Sistem',
                'recipient_name' => $log->recipient_name,
                'recipient_phone' => $log->recipient_phone,
                'message_type' => $log->message_type,
                'message_body' => $log->message_body,
                'delivery_mode' => $log->delivery_mode,
                'status' => $log->status,
                'created_at' => $log->created_at->format('Y-m-d H:i'),
                'time_ago' => $log->created_at->diffForHumans(),
            ]);

        return response()->json(['logs' => $logs]);
    }

    /**
     * Perbarui konfigurasi gateway WhatsApp (Admin).
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user->role !== 'admin') {
            return response()->json(['message' => 'Hanya admin yang dapat memperbarui gateway.'], 403);
        }

        $validated = $request->validate([
            'provider' => 'required|in:manual_direct,fonnte,wablas,custom',
            'token' => 'nullable|string',
            'endpoint' => 'nullable|string',
        ]);

        $school = School::firstOrFail();
        $school->update([
            'whatsapp_gateway_provider' => $validated['provider'],
            'whatsapp_gateway_token' => $validated['token'] ?: null,
            'whatsapp_gateway_endpoint' => $validated['endpoint'] ?: null,
        ]);

        return response()->json([
            'message' => 'Pengaturan WhatsApp Gateway berhasil disimpan.',
            'provider' => $school->whatsapp_gateway_provider,
        ]);
    }

    /**
     * Format nomor ponsel Indonesia ke standar internasional (628xxx).
     */
    private function formatIndonesianPhone(?string $phone): ?string
    {
        if (!$phone) {
            return null;
        }

        // Hapus karakter non-digit
        $cleaned = preg_replace('/[^0-9]/', '', $phone);
        if (empty($cleaned)) {
            return null;
        }

        // Ubah 08xxx -> 628xxx
        if (str_starts_with($cleaned, '08')) {
            return '62' . substr($cleaned, 1);
        }

        // Jika diawali 8xxx -> 628xxx
        if (str_starts_with($cleaned, '8')) {
            return '62' . $cleaned;
        }

        // Jika sudah 628xxx
        if (str_starts_with($cleaned, '628')) {
            return $cleaned;
        }

        return $cleaned;
    }

    /**
     * Kirim pesan melalui API gateway WhatsApp pihak ketiga jika ada token.
     */
    private function dispatchViaGateway(School $school, string $targetPhone, string $message): bool
    {
        try {
            if ($school->whatsapp_gateway_provider === 'fonnte') {
                $response = Http::withHeaders([
                    'Authorization' => $school->whatsapp_gateway_token,
                ])->post('https://api.fonnte.com/send', [
                    'target' => $targetPhone,
                    'message' => $message,
                ]);
                return $response->successful();
            }

            if ($school->whatsapp_gateway_provider === 'wablas') {
                $endpoint = $school->whatsapp_gateway_endpoint ?: 'https://jakarta.wablas.com/api/send-message';
                $response = Http::withHeaders([
                    'Authorization' => $school->whatsapp_gateway_token,
                ])->post($endpoint, [
                    'phone' => $targetPhone,
                    'message' => $message,
                ]);
                return $response->successful();
            }

            if ($school->whatsapp_gateway_endpoint) {
                $response = Http::withHeaders([
                    'Authorization' => "Bearer {$school->whatsapp_gateway_token}",
                ])->post($school->whatsapp_gateway_endpoint, [
                    'phone' => $targetPhone,
                    'message' => $message,
                ]);
                return $response->successful();
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return false;
    }
}
