<?php

namespace Database\Seeders;

use App\Models\Classroom;
use App\Models\QuestionBankItem;
use App\Models\Quiz;
use App\Models\QuizQuestion;
use App\Models\User;
use Illuminate\Database\Seeder;

class Phase07QuizSeeder extends Seeder
{
    public function run(): void
    {
        $teacher = User::where('username', 'guru1')->firstOrFail();
        $classroom = Classroom::where('created_by', $teacher->id)
            ->whereHas('teachingAssignment.classGroup', fn ($q) => $q->where('name', 'XI PPLG 1'))
            ->first() ?? Classroom::where('created_by', $teacher->id)->orderBy('id')->firstOrFail();

        $subjectId = $classroom->teachingAssignment?->subject_id;
        $quiz = Quiz::updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Kuis Formatif 01 — Arsitektur RESTful API & Database Modern'],
            [
                'created_by' => $teacher->id,
                'description' => 'Evaluasi formatif pemahaman arsitektur RESTful API, protokol HTTP, dan perancangan skema database relasional.',
                'instructions' => 'Kerjakan 8 soal pilihan ganda dan 2 soal esai dengan teliti. Waktu pengerjaan maksimal 30 menit. KKM: 75.',
                'opens_at' => now()->subHour(),
                'closes_at' => now()->addDays(7),
                'time_limit_minutes' => 30,
                'max_attempts' => 2,
                'shuffle_questions' => true,
                'shuffle_options' => true,
                'passing_score' => 75,
                'result_policy' => 'immediately',
                'status' => 'published',
                'published_at' => now(),
            ],
        );

        $questions = [
            [
                'multiple_choice',
                'Metode HTTP manakah yang secara semantik standar digunakan untuk memperbarui sebagian (partial update) data pada RESTful API?',
                'Metode PATCH digunakan untuk perubahan sebagian atribut data, sedangkan PUT digunakan untuk menimpa (replace) seluruh resource.',
                10,
                [
                    ['PATCH', true],
                    ['PUT', false],
                    ['POST', false],
                    ['GET', false],
                ],
            ],
            [
                'multiple_choice',
                'Dalam protokol HTTP RESTful API, status code manakah yang menunjukkan bahwa sebuah resource baru telah berhasil dibuat di server?',
                'Status code 201 Created mengindikasikan permintaan POST berhasil dan entitas baru telah tersimpan di sistem.',
                10,
                [
                    ['201 Created', true],
                    ['200 OK', false],
                    ['204 No Content', false],
                    ['302 Found', false],
                ],
            ],
            [
                'multiple_choice',
                'Dalam perancangan basis data relasional, apa tujuan utama penerapan Normalisasi Bentuk Ketiga (3NF)?',
                '3NF mensyaratkan tabel sudah memenuhi 2NF dan tidak memiliki ketergantungan transitif antar kolom non-primary key.',
                10,
                [
                    ['Menghilangkan ketergantungan transitif antar atribut non-kunci', true],
                    ['Menghapus seluruh primary key tabel agar fleksibel', false],
                    ['Menggabungkan seluruh tabel menjadi satu file besar tanpa relasi', false],
                    ['Memperbanyak duplikasi data untuk mempercepat respon query', false],
                ],
            ],
            [
                'multiple_choice',
                'Perintah Git manakah yang digunakan untuk membuat branch baru bernama "feature/auth" sekaligus langsung berpindah ke branch tersebut?',
                'Perintah "git checkout -b feature/auth" membuat branch baru dan langsung checkout ke branch yang bersangkutan.',
                10,
                [
                    ['git checkout -b feature/auth', true],
                    ['git branch new feature/auth', false],
                    ['git merge feature/auth', false],
                    ['git push origin feature/auth', false],
                ],
            ],
            [
                'multiple_choice',
                'Apa perbedaan mendasar antara klausa INNER JOIN dan LEFT JOIN dalam query database MySQL?',
                'INNER JOIN hanya menyajikan baris yang berpasangan di kedua tabel, sementara LEFT JOIN tetap menyajikan seluruh baris tabel kiri.',
                10,
                [
                    ['INNER JOIN hanya mengembalikan baris yang cocok di kedua tabel, sedangkan LEFT JOIN menampilkan semua baris tabel kiri', true],
                    ['INNER JOIN selalu menghasilkan error jika tabel kedua kosong', false],
                    ['LEFT JOIN otomatis menghapus data duplikat pada tabel kanan', false],
                    ['Tidak ada perbedaan sama sekali, keduanya adalah alias', false],
                ],
            ],
            [
                'multiple_choice',
                'Pada framework React (Single Page Application), hook manakah yang digunakan untuk memanggil data (fetch) dari REST API saat komponen dipasang?',
                'useEffect digunakan untuk menangani side effects seperti fetching API, subscription event, atau manipulasi DOM manual.',
                10,
                [
                    ['useEffect', true],
                    ['useState', false],
                    ['useMemo', false],
                    ['useRef', false],
                ],
            ],
            [
                'multiple_choice',
                'Protokol keamanan web aman HTTPS beroperasi secara default pada port TCP nomor berapa?',
                'Port 443 adalah port standar untuk lalu lintas HTTPS terenkripsi SSL/TLS, sedangkan port 80 adalah HTTP biasa.',
                10,
                [
                    ['443', true],
                    ['80', false],
                    ['21', false],
                    ['3306', false],
                ],
            ],
            [
                'multiple_choice',
                'Pada struktur arsitektur framework Laravel, direktori manakah tempat penyimpanan kelas-kelas Controller API?',
                'Controller berada di folder app/Http/Controllers untuk mengatur alur logika request dan response.',
                10,
                [
                    ['app/Http/Controllers', true],
                    ['routes/api', false],
                    ['database/seeders', false],
                    ['resources/views', false],
                ],
            ],
            [
                'essay',
                'Jelaskan perbedaan mendasar antara autentikasi berbasis Session (Stateful) dan Token seperti JWT / Laravel Sanctum (Stateless)!',
                'Penilaian mengukur pemahaman tentang penyimpanan sesi di memory/file server vs verifikasi kriptografi token di header Authorization.',
                10,
                [],
            ],
            [
                'essay',
                'Uraikan mengapa penggunaan Database Transaction (DB::transaction) sangat penting pada proses bisnis seperti checkout atau mutasi saldo!',
                'Penilaian mengukur pemahaman tentang prinsip ACID (Atomicity, Consistency, Isolation, Durability) dan rollback jika terjadi kegagalan sistem.',
                10,
                [],
            ],
        ];

        foreach ($questions as $index => [$type, $text, $explanation, $points, $options]) {
            $item = QuestionBankItem::updateOrCreate(
                ['school_id' => $teacher->school_id, 'created_by' => $teacher->id, 'question' => $text],
                ['subject_id' => $subjectId, 'type' => $type, 'explanation' => $explanation, 'default_points' => $points],
            );
            foreach ($options as $optionIndex => [$optionText, $isCorrect]) {
                $item->options()->updateOrCreate(
                    ['position' => $optionIndex + 1],
                    ['option_text' => $optionText, 'is_correct' => $isCorrect],
                );
            }
            QuizQuestion::updateOrCreate(
                ['quiz_id' => $quiz->id, 'question_bank_item_id' => $item->id],
                ['points' => $points, 'position' => $index + 1],
            );
        }
    }
}

