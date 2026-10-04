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
        $classroom = Classroom::where('created_by', $teacher->id)->orderBy('id')->firstOrFail();
        $subjectId = $classroom->teachingAssignment?->subject_id;
        $quiz = Quiz::updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Kuis Aktif — Pemahaman Materi'],
            [
                'created_by' => $teacher->id,
                'description' => 'Kuis pilihan ganda dan esai untuk mengukur pemahaman materi.',
                'instructions' => 'Jawab seluruh soal dan kirim sebelum waktu pengerjaan berakhir.',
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
            ['multiple_choice', 'Apa tujuan utama mempelajari konsep dasar sebelum praktik?', 'Konsep dasar membantu memilih langkah yang tepat saat menghadapi kasus.', 10, [['Memahami alasan di balik langkah kerja', true], ['Menghafal semua jawaban tanpa konteks', false], ['Menghindari evaluasi hasil', false], ['Mengurangi kebutuhan latihan', false]]],
            ['multiple_choice', 'Langkah pertama yang paling tepat saat menganalisis sebuah masalah adalah ...', 'Masalah perlu dipahami sebelum menentukan solusi.', 10, [['Mengidentifikasi fakta dan tujuan masalah', true], ['Langsung memilih jawaban tercepat', false], ['Mengabaikan informasi yang tersedia', false], ['Menyalin penyelesaian orang lain', false]]],
            ['multiple_choice', 'Mengapa bukti atau data pendukung diperlukan dalam sebuah kesimpulan?', 'Bukti membantu menguji apakah kesimpulan didukung informasi.', 10, [['Agar kesimpulan dapat dipertanggungjawabkan', true], ['Agar jawaban menjadi lebih panjang', false], ['Untuk mengganti proses berpikir', false], ['Supaya tidak perlu menyebut sumber', false]]],
            ['multiple_choice', 'Manakah contoh penerapan berpikir kritis?', 'Berpikir kritis menilai bukti dan membandingkan alternatif.', 10, [['Membandingkan beberapa sumber sebelum menyimpulkan', true], ['Menerima informasi pertama tanpa pemeriksaan', false], ['Menghapus data yang tidak sesuai dugaan', false], ['Menghindari pertanyaan lanjutan', false]]],
            ['multiple_choice', 'Sebuah hasil tidak sesuai perkiraan. Tindakan belajar yang paling tepat adalah ...', 'Evaluasi proses dapat mengungkap penyebab perbedaan hasil.', 10, [['Memeriksa kembali langkah dan asumsi yang digunakan', true], ['Mengubah hasil tanpa memeriksa proses', false], ['Mengabaikan hasil pengamatan', false], ['Mengulang cara yang sama tanpa evaluasi', false]]],
            ['multiple_choice', 'Apa manfaat menyusun langkah kerja secara berurutan?', 'Urutan yang jelas meningkatkan konsistensi dan memudahkan pemeriksaan.', 10, [['Proses lebih konsisten dan mudah diperiksa', true], ['Semua masalah menjadi identik', false], ['Data tidak lagi dibutuhkan', false], ['Hasil selalu benar tanpa evaluasi', false]]],
            ['multiple_choice', 'Informasi dari dua sumber berbeda menunjukkan hasil berbeda. Apa yang sebaiknya dilakukan?', 'Periksa metode, konteks, dan kredibilitas sumber.', 10, [['Menilai metode dan konteks kedua sumber', true], ['Memilih sumber yang paling singkat', false], ['Mengabaikan keduanya', false], ['Menggabungkan angka tanpa pemeriksaan', false]]],
            ['multiple_choice', 'Manakah cara yang baik untuk menyampaikan hasil kerja?', 'Komunikasi yang baik menjelaskan proses, bukti, dan kesimpulan.', 10, [['Menyampaikan proses dan bukti secara runtut', true], ['Hanya menampilkan kesimpulan tanpa alasan', false], ['Menghilangkan keterbatasan data', false], ['Menggunakan istilah tanpa penjelasan', false]]],
            ['essay', 'Jelaskan satu konsep dari materi yang dipelajari dan berikan contoh penerapannya di sekolah.', 'Jawaban dinilai berdasarkan ketepatan konsep dan relevansi contoh.', 10, []],
            ['essay', 'Uraikan langkah yang akan Anda lakukan untuk memeriksa apakah sebuah kesimpulan didukung oleh bukti.', 'Jawaban dinilai berdasarkan urutan analisis dan penggunaan bukti.', 10, []],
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
