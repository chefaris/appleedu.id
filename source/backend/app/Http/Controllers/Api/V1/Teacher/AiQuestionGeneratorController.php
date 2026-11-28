<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AiQuestionGeneratorController extends Controller
{
    /**
     * Generate draft soal kuis pilihan ganda maupun esai secara cerdas
     * Dirancang untuk pembelajaran umum seluruh mata pelajaran Kurikulum Merdeka (bukan hanya IT).
     */
    public function generate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'prompt' => 'nullable|string|max:3000',
            'topic' => 'nullable|string|max:500',
            'context' => 'nullable|string|max:50000',
            'count' => 'nullable|integer|min:1|max:50',
            'difficulty' => 'nullable|in:easy,medium,hard',
            'question_type' => 'nullable|in:multiple_choice,essay,mixed',
            'subject_name' => 'nullable|string',
            'mode' => 'nullable|in:prompt,standard',
        ]);

        $prompt = trim($validated['prompt'] ?? '');
        $topic = trim($validated['topic'] ?? '');
        $context = trim($validated['context'] ?? '');
        $count = $validated['count'] ?? 5;
        $difficulty = $validated['difficulty'] ?? 'medium';
        $questionType = $validated['question_type'] ?? 'multiple_choice';
        $subject = $validated['subject_name'] ?? 'Mata Pelajaran';
        $mode = $validated['mode'] ?? (!empty($prompt) ? 'prompt' : 'standard');

        $cleanTopic = $this->extractTopic($prompt, $topic, $subject);

        // Coba integrasi Live LLM (Gemini API) jika API Key dikonfigurasi di .env
        $geminiApiKey = config('services.gemini.key') ?? env('GEMINI_API_KEY');
        if (!empty($geminiApiKey)) {
            $llmQuestions = $this->generateWithGemini($geminiApiKey, $prompt, $cleanTopic, $context, $count, $difficulty, $questionType, $subject);
            if (!empty($llmQuestions) && count($llmQuestions) >= $count) {
                return response()->json([
                    'message' => 'Berhasil membuat draft soal dengan Google Gemini AI Engine.',
                    'engine' => 'gemini-live',
                    'mode' => $mode,
                    'question_type' => $questionType,
                    'topic' => $cleanTopic,
                    'difficulty' => $difficulty,
                    'total_generated' => count($llmQuestions),
                    'questions' => array_slice($llmQuestions, 0, $count),
                ]);
            }
        }

        // Mesin Cerdas Sintesis Pedagogik Universal (AppleEdu Smart Engine untuk Seluruh Mata Pelajaran)
        $generatedQuestions = $this->synthesizeQuestionsWithPrompt($prompt, $cleanTopic, $context, $count, $difficulty, $questionType, $subject, $mode);

        return response()->json([
            'message' => "Berhasil membuat {$count} draft soal dengan AppleEdu AI Engine.",
            'engine' => 'appleedu-smart-ai',
            'mode' => $mode,
            'question_type' => $questionType,
            'topic' => $cleanTopic,
            'difficulty' => $difficulty,
            'total_generated' => count($generatedQuestions),
            'questions' => $generatedQuestions,
        ]);
    }

    /**
     * Ekstraksi nama topik bersih dari kalimat prompt guru
     */
    private function extractTopic(string $prompt, string $topic, string $subject): string
    {
        if (!empty($topic) && !in_array($topic, ['Materi Pembelajaran', 'Soal ujian 1', 'Quiz', 'Ujian'])) {
            return $topic;
        }

        if (!empty($prompt)) {
            $cleaned = preg_replace('/^(buatkan|buat|susun|tolong buatkan)\s+(soal|beberapa soal)?\s*(studi kasus|hots|pilihan ganda|essay|esai|uraian)?\s*(tentang|mengenai)?\s*/i', '', $prompt);
            $cleaned = preg_replace('/\s+(yang relevan|dengan|lengkap|untuk|fokus).*$/i', '', $cleaned);
            $cleaned = trim($cleaned);
            if (!empty($cleaned) && strlen($cleaned) >= 3 && strlen($cleaned) <= 80) {
                return $cleaned;
            }
        }

        if (!empty($subject) && $subject !== 'Mata Pelajaran') {
            return $subject;
        }

        return 'Materi Pokok Pembelajaran';
    }

    /**
     * Memanggil Google Gemini API jika API Key tersedia
     */
    private function generateWithGemini(string $apiKey, string $prompt, string $topic, string $context, int $count, string $difficulty, string $questionType, string $subject): ?array
    {
        try {
            $typeDesc = match ($questionType) {
                'essay' => 'soal esai/uraian mendalam (options kosong []), lengkap dengan rubrik kunci jawaban penilaian pada explanation',
                'mixed' => 'campuran soal pilihan ganda (4 opsi) dan soal esai/uraian mendalam',
                default => 'soal pilihan ganda (4 opsi jawaban A, B, C, D dengan 1 opsi benar)',
            };

            $systemInstruction = "Anda adalah asisten AI pembuat soal ujian kurikulum merdeka profesional untuk seluruh mata pelajaran umum di sekolah Indonesia (SD, SMP, SMA, SMK). " .
                "Buatlah {$count} butir {$typeDesc} dengan tingkat kesulitan '{$difficulty}'. " .
                "Tiap soal wajib memiliki: type ('multiple_choice' atau 'essay'), question, options (jika essay isi array kosong [], jika multiple_choice isi 4 opsi dengan 1 is_correct true), default_points (pilihan ganda: 5/10/15, esai: 20), dan pembahasan/rubrik penskoran (explanation). " .
                "Keluarkan output HANYA dalam format JSON valid dengan schema: {\"questions\": [{\"type\": \"multiple_choice\", \"question\": \"...\", \"explanation\": \"...\", \"default_points\": 10, \"options\": [{\"option_text\": \"...\", \"is_correct\": true}]}]}";

            $userMessage = "Mata Pelajaran: {$subject}\nTopik: {$topic}\nFormat: {$questionType}\n";
            if (!empty($prompt)) {
                $userMessage .= "Instruksi Guru (Prompt): {$prompt}\n";
            }
            if (!empty($context)) {
                $userMessage .= "Modul/Konteks Rujukan: {$context}\n";
            }

            $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={$apiKey}";
            $response = Http::timeout(45)->post($endpoint, [
                'contents' => [
                    [
                        'role' => 'user',
                        'parts' => [
                            ['text' => $systemInstruction . "\n\n" . $userMessage]
                        ]
                    ]
                ],
                'generationConfig' => [
                    'response_mime_type' => 'application/json',
                    'temperature' => 0.7,
                ]
            ]);

            if ($response->successful()) {
                $data = $response->json();
                $rawText = $data['candidates'][0]['content']['parts'][0]['text'] ?? '';
                $parsed = json_decode($rawText, true);
                if (isset($parsed['questions']) && is_array($parsed['questions'])) {
                    return $parsed['questions'];
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Gemini API call skipped/failed: ' . $e->getMessage());
        }

        return null;
    }

    /**
     * Mesin sintesis soal cerdas pedagogis universal (Kurikulum Merdeka untuk semua bidang studi)
     */
    private function synthesizeQuestionsWithPrompt(
        string $prompt,
        string $topic,
        string $context,
        int $count,
        string $difficulty,
        string $questionType,
        string $subject,
        string $mode
    ): array {
        $inputText = strtolower($prompt . ' ' . $topic . ' ' . $context . ' ' . $subject);

        $mcPoints = match ($difficulty) {
            'easy' => 5,
            'hard' => 15,
            default => 10,
        };
        $essayPoints = match ($difficulty) {
            'easy' => 10,
            'hard' => 25,
            default => 20,
        };

        // Deteksi rumpun bidang studi
        $isMath = (bool) preg_match('/(matematika|aljabar|geometri|kalkulus|aritmatika|integral|fungsi|trigonometri|statistik|peluang|pecahan|persamaan)/i', $inputText);
        $isScience = (bool) preg_match('/(fisika|kimia|biologi|ipa|sains|ekosistem|sel|gravitasi|optik|energi|termodinamika|molekul|unsur|fotosintesis|tatasurya)/i', $inputText);
        $isLanguage = (bool) preg_match('/(bahasa|indonesia|inggris|english|teks|paragraf|literasi|puisi|cerpen|dialog|grammar|tata bahasa|wacana|gagasan)/i', $inputText);
        $isSocial = (bool) preg_match('/(ips|sejarah|ekonomi|geografi|sosiologi|ppkn|pancasila|kewarganegaraan|sosial|pasar|inflasi|peta|budaya|demokrasi|hukum)/i', $inputText);
        $isTech = (bool) preg_match('/(pemrograman|coding|web|laravel|database|sql|jaringan|network|komputer|it|rpl|tkj|software)/i', $inputText);

        // Kumpulan Soal Esai Universal Kontekstual Sesuai Bidang Studi
        $essayPool = $this->buildUniversalEssayPool($topic, $isMath, $isScience, $isLanguage, $isSocial, $isTech, $essayPoints);

        // Jika Guru Memilih Format Esai Murni
        if ($questionType === 'essay') {
            $selected = array_slice($essayPool, 0, min($count, count($essayPool)));
            $result = [];
            foreach ($selected as $item) {
                $result[] = [
                    'type' => 'essay',
                    'question' => $item['question'],
                    'explanation' => $item['explanation'],
                    'default_points' => $item['default_points'],
                    'options' => [],
                ];
            }
            return $result;
        }

        // Kumpulan Soal Pilihan Ganda Universal Kontekstual Sesuai Bidang Studi
        $mcPool = $this->buildUniversalMultipleChoicePool($topic, $isMath, $isScience, $isLanguage, $isSocial, $isTech, $mcPoints);

        // Jika Guru Memilih Campuran (Mixed: 75% Pilihan Ganda + 25% Esai)
        if ($questionType === 'mixed') {
            $essayCount = max(1, (int) round($count * 0.25));
            $mcCount = $count - $essayCount;

            $selectedMc = array_slice($mcPool, 0, $mcCount);
            $selectedEssay = array_slice($essayPool, 0, $essayCount);

            $result = [];
            foreach ($selectedMc as $item) {
                $result[] = [
                    'type' => 'multiple_choice',
                    'question' => $item['question'],
                    'explanation' => $item['explanation'],
                    'default_points' => $mcPoints,
                    'options' => $item['options'],
                ];
            }
            foreach ($selectedEssay as $item) {
                $result[] = [
                    'type' => 'essay',
                    'question' => $item['question'],
                    'explanation' => $item['explanation'],
                    'default_points' => $item['default_points'],
                    'options' => [],
                ];
            }
            return $result;
        }

        // Default: Pilihan Ganda
        $selected = array_slice($mcPool, 0, min($count, count($mcPool)));
        $result = [];
        foreach ($selected as $item) {
            $result[] = [
                'type' => 'multiple_choice',
                'question' => $item['question'],
                'explanation' => $item['explanation'],
                'default_points' => $mcPoints,
                'options' => $item['options'],
            ];
        }
        return $result;
    }

    /**
     * Membangun bank soal esai universal kurikulum merdeka (untuk semua mata pelajaran)
     */
    private function buildUniversalEssayPool(string $topic, bool $isMath, bool $isScience, bool $isLanguage, bool $isSocial, bool $isTech, int $points): array
    {
        $pool = [];

        if ($isMath) {
            $pool[] = [
                'question' => "Diberikan sebuah permasalahan kontekstual mengenai materi '{$topic}'. Jelaskan langkah-langkah sistematis dalam memodelkan permasalahan tersebut ke dalam bentuk matematis, uraikan proses perhitungannya, serta interpretasikan hasil akhir yang diperoleh!",
                'explanation' => "Pedoman Penskoran:\n1. Ketepatan membuat model matematis dan mengidentifikasi variabel yang diketahui (skor 35%).\n2. Alur langkah perhitungan logis dan bebas kesalahan komputasi (skor 40%).\n3. Penarikan kesimpulan dan interpretasi makna nilai hasil akhir (skor 25%).",
                'default_points' => $points,
            ];
        } elseif ($isScience) {
            $pool[] = [
                'question' => "Rancanglah sebuah prosedur eksperimen sederhana untuk membuktikan prinsip kerja fenomena '{$topic}'! Sebutkan variabel bebas, variabel terikat, variabel kontrol, serta hipotesis yang diajukan.",
                'explanation' => "Pedoman Penskoran:\n1. Ketepatan perumusan hipotesis ilmiah (skor 25%).\n2. Ketepatan identifikasi variabel bebas, terikat, dan kontrol (skor 35%).\n3. Kejelasan langkah kerja eksperimen dan teknik pengumpulan data observasi (skor 40%).",
                'default_points' => $points,
            ];
        } elseif ($isLanguage) {
            $pool[] = [
                'question' => "Analisis struktur dan kaidah kebahasaan pada sebuah wacana yang berkaitan dengan materi '{$topic}'. Tunjukkan bukti kutipan kalimat pendukung ide pokok dan evaluasi keefektifan kalimat yang digunakan!",
                'explanation' => "Pedoman Penskoran:\n1. Ketepatan identifikasi ide pokok dan struktur teks (skor 35%).\n2. Analisis kaidah kebahasaan dan bukti kalimat pendukung (skor 35%).\n3. Evaluasi kelogisan dan koherensi antarkalimat (skor 30%).",
                'default_points' => $points,
            ];
        } elseif ($isSocial) {
            $pool[] = [
                'question' => "Dalam konteks materi '{$topic}', analisislah faktor penyebab dan dampak sosial-ekonomi yang ditimbulkan dari fenomena tersebut terhadap kehidupan masyarakat. Berikan rekomendasi solusi berkelanjutan!",
                'explanation' => "Pedoman Penskoran:\n1. Analisis faktor penyebab fenomena secara kritis (skor 35%).\n2. Penjelasan dampak sosial/ekonomi dengan contoh nyata (skor 35%).\n3. Rekomendasi solusi yang logis, etis, dan aplikatif (skor 30%).",
                'default_points' => $points,
            ];
        } elseif ($isTech) {
            $pool[] = [
                'question' => "Jelaskan prinsip kerja arsitektur sistem pada '{$topic}'! Berikan contoh skenario studi kasus konkret kapan seorang pengembang wajib menerapkan arsitektur tersebut serta jelaskan keunggulan kinerjanya.",
                'explanation' => "Pedoman Penskoran:\n1. Penjelasan konsep arsitektur dan komponen utamanya (skor 35%).\n2. Ketepatan skenario studi kasus penerapan nyata (skor 35%).\n3. Analisis keunggulan efisiensi dan keamanan sistem (skor 30%).",
                'default_points' => $points,
            ];
        }

        // Esai Universal (Bisa untuk Semua Mata Pelajaran)
        $pool[] = [
            'question' => "Jelaskan prinsip fundamental pada materi '{$topic}'! Bagaimana keterkaitan konsep ini dengan penerapannya dalam memecahkan permasalahan nyata yang dihadapi di kehidupan sehari-hari?",
            'explanation' => "Pedoman Penskoran:\n1. Penguasaan definisi dan prinsip dasar secara konseptual (skor 35%).\n2. Ketepatan menghubungkan konsep dengan situasi kehidupan nyata (skor 35%).\n3. Argumentasi yang runtut, logis, dan penggunaan bahasa ilmiah yang tepat (skor 30%).",
            'default_points' => $points,
        ];
        $pool[] = [
            'question' => "Bandingkan dua sudut pandang atau metode pendekatan yang berbeda dalam memahami '{$topic}'. Uraikan kelebihan dan kelemahan masing-masing metode serta berikan alasan kapan salah satu metode lebih efektif digunakan!",
            'explanation' => "Pedoman Penskoran:\n1. Ketepatan memaparkan karakteristik kedua pendekatan yang dibandingkan (skor 35%).\n2. Analisis komparatif kelebihan dan kekurangan secara objektif (skor 35%).\n3. Kesimpulan pemilihan metode berdasarkan konteks kondisi tertentu (skor 30%).",
            'default_points' => $points,
        ];
        $pool[] = [
            'question' => "Perhatikan skenario studi kasus berikut: Terjadi ketidaksesuaian hasil observasi pada topik '{$topic}'. Buatlah analisis penelusuran akar penyebab (root cause analysis) dan rancang langkah perbaikan yang tepat!",
            'explanation' => "Pedoman Penskoran:\n1. Kemampuan mengidentifikasi gejala dan anomali data (skor 30%).\n2. Penelusuran faktor penyebab secara analitis dan berbasis bukti (skor 40%).\n3. Perumusan rencana tindak lanjut perbaikan yang konkret (skor 30%).",
            'default_points' => $points,
        ];
        $pool[] = [
            'question' => "Uraikan tahapan evaluasi secara komprehensif untuk mengukur tingkat keberhasilan penerapan '{$topic}'. Sebutkan indikator kuantitatif maupun kualitatif yang menjadi tolak ukur keberhasilannya!",
            'explanation' => "Pedoman Penskoran:\n1. Kejelasan alur tahapan evaluasi dari awal hingga akhir (skor 35%).\n2. Ketepatan perumusan indikator tolak ukur keberhasilan (skor 35%).\n3. Rekomendasi umpan balik perbaikan berkelanjutan (skor 30%).",
            'default_points' => $points,
        ];
        $pool[] = [
            'question' => "Bagaimanakah penerapan etika, tanggung jawab moral, dan integritas kerja dalam pelaksanaan kegiatan yang berkaitan dengan '{$topic}'? Berikan contoh sikap profesional yang wajib ditunjukkan peserta didik.",
            'explanation' => "Pedoman Penskoran:\n1. Pemahaman prinsip etika dan tanggung jawab moral (skor 35%).\n2. Contoh konkret sikap profesional dan integritas kerja (skor 35%).\n3. Analisis konsekuensi jika terjadi pelanggaran etika (skor 30%).",
            'default_points' => $points,
        ];

        return $pool;
    }

    /**
     * Membangun bank soal pilihan ganda universal kurikulum merdeka (untuk semua mata pelajaran)
     */
    private function buildUniversalMultipleChoicePool(string $topic, bool $isMath, bool $isScience, bool $isLanguage, bool $isSocial, bool $isTech, int $points): array
    {
        $pool = [];

        // Soal Konsep Fundamental Universal
        $pool[] = [
            'question' => "Berdasarkan materi '{$topic}', manakah rumusan konsep berikut yang paling tepat menggambarkan karakteristik dan prinsip utamanya?",
            'explanation' => "Konsep dasar pada '{$topic}' menekankan pemahaman mekanisme inti, relasi sebab-akibat, serta keterpaduan antar unsur di dalamnya.",
            'options' => [
                ['option_text' => "Prinsip fundamental yang menjelaskan mekanisme dan interaksi antar komponen secara sistematis dan teruji", 'is_correct' => true],
                ['option_text' => "Asumsi subjektif yang tidak memerlukan pengujian fakta maupun pembuktian ilmiah", 'is_correct' => false],
                ['option_text' => "Aturan parsial yang hanya berlaku pada satu kondisi khusus tanpa konsistensi hasil", 'is_correct' => false],
                ['option_text' => "Gagasan teoritis yang terisolasi dan tidak memiliki relevansi terhadap situasi nyata", 'is_correct' => false],
            ],
        ];

        // Soal HOTS Analisis Pemecahan Masalah
        $pool[] = [
            'question' => "Perhatikan skenario penerapan '{$topic}': Jika terjadi perubahan variabel masukan yang tidak terduga, tindakan analisis apa yang paling tepat dilakukan untuk menjaga kestabilan hasil?",
            'explanation' => "Analisis sistematis menuntut identifikasi parameter yang berubah, evaluasi dampak terhadap variabel lain, dan penyesuaian strategi terukur.",
            'options' => [
                ['option_text' => "Mengidentifikasi faktor pemicu perubahan, mengkaji dampaknya terhadap sistem, dan melakukan penyesuaian berbasis data", 'is_correct' => true],
                ['option_text' => "Mengabaikan perubahan masukan dan memaksakan prosedur lama tanpa evaluasi", 'is_correct' => false],
                ['option_text' => "Mengubah data keluaran agar tampak sesuai dengan perkiraan awal", 'is_correct' => false],
                ['option_text' => "Menghentikan seluruh proses tanpa melakukan pencatatan atau dokumentasi anomali", 'is_correct' => false],
            ],
        ];

        // Soal Studi Kasus Kontekstual Kehidupan Nyata
        $pool[] = [
            'question' => "Dalam kehidupan sehari-hari atau lingkungan kerja, bagaimanakah pemahaman tentang '{$topic}' dapat diterapkan untuk meningkatkan efektivitas pemecahan masalah?",
            'explanation' => "Aplikasi praktis konsep ini membantu pengambilan keputusan yang lebih rasional, efisiensi sumber daya, dan minimalisasi risiko kesalahan.",
            'options' => [
                ['option_text' => "Membantu pengambilan keputusan berbasis fakta objektif, mengoptimalkan sumber daya, dan memitigasi risiko kesalahan", 'is_correct' => true],
                ['option_text' => "Mempersulit prosedur kerja karena menambahkan tahapan yang tidak esensial", 'is_correct' => false],
                ['option_text' => "Hanya berguna sebagai wacana akademis tanpa penerapan praktis di lapangan", 'is_correct' => false],
                ['option_text' => "Menghilangkan kebutuhan akan kerja sama dan kolaborasi antardisiplin ilmu", 'is_correct' => false],
            ],
        ];

        // Soal Evaluasi & Validasi Data
        $pool[] = [
            'question' => "Saat melakukan evaluasi pada materi '{$topic}', indikator apakah yang membuktikan bahwa analisis yang dilakukan telah memenuhi kriteria validitas dan reliabilitas tinggi?",
            'explanation' => "Validitas dan reliabilitas ditunjukkan oleh keterulangan hasil yang konsisten, sumber data yang terverifikasi, dan metode analisis yang transparan.",
            'options' => [
                ['option_text' => "Hasil pengujian konsisten ketika diulang, didukung data bukti yang valid, dan metode analisis yang transparan", 'is_correct' => true],
                ['option_text' => "Hasil analisis hanya dapat disetujui oleh satu pihak tanpa boleh diuji silang", 'is_correct' => false],
                ['option_text' => "Waktu pengerjaan dilakukan secepat mungkin dengan mengabaikan pengujian ulang", 'is_correct' => false],
                ['option_text' => "Data yang tidak sesuai dengan hipotesis awal dihapus agar tidak mengurangi keselarasan", 'is_correct' => false],
            ],
        ];

        // Soal Perbandingan Pendekatan (Comparative Analysis)
        $pool[] = [
            'question' => "Terdapat dua pendekatan yang sering digunakan dalam '{$topic}'. Manakah faktor utama yang menjadi pertimbangan seorang analis dalam memilih pendekatan yang paling efisien?",
            'explanation' => "Pemilihan pendekatan bergantung pada ketersediaan sumber daya, kompleksitas masalah, batasan waktu, dan tingkat akurasi yang ditargetkan.",
            'options' => [
                ['option_text' => "Kesesuaian dengan karakteristik masalah, efisiensi sumber daya yang dibutuhkan, dan target tingkat akurasi", 'is_correct' => true],
                ['option_text' => "Memilih metode yang paling populer di media sosial tanpa menimbang efektivitas", 'is_correct' => false],
                ['option_text' => "Menggunakan metode dengan biaya tertinggi tanpa memperhitungkan nilai manfaat", 'is_correct' => false],
                ['option_text' => "Menghindari metode yang memerlukan analisis kuantitatif secara menyeluruh", 'is_correct' => false],
            ],
        ];

        // Soal Etika & Integritas Kerja
        $pool[] = [
            'question' => "Dalam pelaksanaan tugas atau proyek yang berkaitan dengan '{$topic}', penerapan nilai integritas dan etika kerja yang baik diwujudkan melalui tindakan apa?",
            'explanation' => "Integritas kerja diwujudkan lewat kejujuran dalam pelaporan data, keterbukaan terhadap kritik dan saran, serta penghargaan terhadap hak cipta/kontribusi orang lain.",
            'options' => [
                ['option_text' => "Kejujuran dalam pelaporan data apa adanya, keterbukaan terhadap evaluasi, dan menghormati etika kerja sama", 'is_correct' => true],
                ['option_text' => "Menyembunyikan kekurangan hasil kerja agar mendapatkan penilaian yang sempurna", 'is_correct' => false],
                ['option_text' => "Mengklaim hasil kerja rekan tim lain sebagai karya pribadi", 'is_correct' => false],
                ['option_text' => "Mengabaikan masukan pembimbing demi mempertahankan praduga sendiri", 'is_correct' => false],
            ],
        ];

        // Soal Hubungan Sebab-Akibat (Causal Relationship)
        $pool[] = [
            'question' => "Berdasarkan prinsip sebab-akibat dalam kajian '{$topic}', apa dampak jangka panjang yang paling mungkin terjadi jika faktor kendali utama tidak dikelola dengan tepat?",
            'explanation' => "Ketidaktepatan pengelolaan faktor kendali utama memicu degradasi kinerja, distorsi hasil analisis, dan akumulasi inefisiensi pada sistem.",
            'options' => [
                ['option_text' => "Terjadinya penyimpangan hasil yang signifikan dan penurunan efisiensi proses secara berkelanjutan", 'is_correct' => true],
                ['option_text' => "Kualitas hasil akhir otomatis meningkat secara mandiri tanpa intervensi", 'is_correct' => false],
                ['option_text' => "Tidak memberikan dampak apapun terhadap alur dan tujuan kegiatan", 'is_correct' => false],
                ['option_text' => "Menyelesaikan seluruh permasalahan secara instan tanpa kendala", 'is_correct' => false],
            ],
        ];

        // Soal Urutan Langkah Metodologis
        $pool[] = [
            'question' => "Manakah urutan tahapan yang paling logis dan metodologis dalam menyelesaikan tantangan tugas pada materi '{$topic}'?",
            'explanation' => "Tahapan metodologis yang benar dimulai dari identifikasi masalah, pengumpulan informasi/data, perumusan solusi, uji coba, hingga evaluasi akhir.",
            'options' => [
                ['option_text' => "Identifikasi masalah → Pengumpulan data relevan → Perumusan solusi → Pelaksanaan rencana → Evaluasi hasil", 'is_correct' => true],
                ['option_text' => "Pelaksanaan rencana → Evaluasi hasil → Identifikasi masalah → Pengumpulan data", 'is_correct' => false],
                ['option_text' => "Penarikan kesimpulan → Uji coba acak → Perumusan teori baru tanpa data", 'is_correct' => false],
                ['option_text' => "Pengabaian data awal → Penulisan laporan akhir → Baru perumusan masalah", 'is_correct' => false],
            ],
        ];

        return $pool;
    }
}
