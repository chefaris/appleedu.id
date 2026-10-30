<?php

namespace Database\Seeders;

use App\Models\Classroom;
use App\Models\ClassEnrollment;
use App\Models\CourseSection;
use App\Models\LearningMaterial;
use App\Models\MaterialProgress;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

class Phase05DigitalClassroomSeeder extends Seeder
{
    public function run(): void
    {
        $student = User::where('username', 'siswa')->firstOrFail();
        $studentClassId = ClassEnrollment::where('student_id', $student->id)->where('status', 'active')->value('class_group_id');
        $assignments = TeachingAssignment::query()
            ->with(['teacher', 'subject', 'classGroup'])
            ->orderBy('id')
            ->get();

        // Ensure sample downloadable material files exist
        $storageDir = 'learning-materials';
        Storage::disk('public')->makeDirectory($storageDir);
        $samplePdfPath = "{$storageDir}/Modul-Praktik-SMK-TI.pdf";
        if (! Storage::disk('public')->exists($samplePdfPath)) {
            Storage::disk('public')->put($samplePdfPath, "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000010 00000 n\n0000000053 00000 n\n0000000102 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n185\n%%EOF");
        }

        $subjectSyllabus = [
            'PWPB' => [
                [
                    'title' => 'Bab 1 • Arsitektur RESTful API & Backend Laravel Modern',
                    'description' => 'Konsep client-server, HTTP verbs (GET, POST, PUT, DELETE), JSON formatting, dan route model binding.',
                    'materials' => [
                        [
                            'title' => 'Panduan Desain REST API & Controller Laravel',
                            'type' => 'text',
                            'summary' => 'Pelajari cara merancang endpoint RESTful API yang bersih, aman, dan mematuhi konvensi HTTP standar industri.',
                            'content' => "## Panduan Arsitektur RESTful API\n\nDalam pengembangan perangkat lunak modern, arsitektur RESTful API memisahkan backend data processing dari frontend user interface secara elegan.\n\n### 1. Prinsip Utama HTTP Methods:\n- **GET**: Mengambil resource data tanpa efek samping (Idempotent).\n- **POST**: Membuat data atau entitas baru di server.\n- **PUT / PATCH**: Memperbarui resource secara penuh (PUT) atau sebagian (PATCH).\n- **DELETE**: Menghapus data spesifik berdasarkan primary identifier.\n\n### 2. Standar Respons JSON:\nSetiap endpoint API harus mengembalikan status code HTTP yang akurat:\n- `200 OK` : Permintaan berhasil diproses.\n- `201 Created` : Entitas baru berhasil dibuat.\n- `422 Unprocessable Entity` : Validasi input payload gagal.\n- `401 Unauthorized` : Kredensial tidak valid atau token kadaluarsa.",
                            'duration' => 30,
                            'url' => 'https://laravel.com/docs/routing#api-resource-routes',
                        ],
                        [
                            'title' => 'E-Book Modul Praktikum REST API SMK TI Pratama',
                            'type' => 'file',
                            'summary' => 'Modul PDF praktikum laboratorium pemrograman web untuk kelas XI PPLG.',
                            'content' => null,
                            'file_path' => $samplePdfPath,
                            'original_name' => 'Modul-Praktikum-REST-API-XI-PPLG.pdf',
                            'mime_type' => 'application/pdf',
                            'duration' => 45,
                            'url' => null,
                        ],
                    ],
                ],
                [
                    'title' => 'Bab 2 • Integrasi Frontend React & State Management',
                    'description' => 'Mengkonsumsi endpoint API, penanganan state asynchronous, hooks, dan rendering data dinamis.',
                    'materials' => [
                        [
                            'title' => 'Implementasi Axios & Custom Hooks pada React',
                            'type' => 'text',
                            'summary' => 'Teknik fetch data dari backend Laravel ke aplikasi Single Page Application (SPA).',
                            'content' => "## Integrasi Frontend dan Backend Modern\n\nUntuk membangun aplikasi interaktif, kita menghubungkan komponen React dengan endpoint API backend.\n\n```javascript\n// Contoh fetch asynchronous dengan Axios\nuseEffect(() => {\n  async function fetchCourses() {\n    const response = await api.get('/api/v1/student/classrooms');\n    setCourses(response.data.data);\n  }\n  fetchCourses();\n}, []);\n```\n\nPastikan selalu menangani error state dan loading skeleton agar pengalaman pengguna tetap responsif dan nyaman.",
                            'duration' => 35,
                            'url' => 'https://react.dev/reference/react/useEffect',
                        ],
                    ],
                ],
            ],
            'BASISDATA' => [
                [
                    'title' => 'Bab 1 • Perancangan Skema Database Relasional (1NF-3NF)',
                    'description' => 'Tahapan normalisasi database untuk mencegah redundansi, anomali update, dan anomali delete.',
                    'materials' => [
                        [
                            'title' => 'Konsep & Studi Kasus Normalisasi Database 3NF',
                            'type' => 'text',
                            'summary' => 'Memahami aturan 1NF (nilai atomik), 2NF (ketergantungan fungsional penuh), dan 3NF (bebas ketergantungan transitif).',
                            'content' => "## Mengapa Normalisasi Diperlukan?\n\nDatabase tanpa normalisasi yang baik akan mengalami kebocoran memori, data ganda, dan inkonsistensi saat transaksi tinggi.\n\n### Tahapan Normalisasi:\n1. **1NF (First Normal Form)**: Tidak ada repeating group, setiap sel bernilai tunggal (atomic value).\n2. **2NF (Second Normal Form)**: Sudah memenuhi 1NF, dan semua atribut non-kunci bergantung penuh pada Primary Key.\n3. **3NF (Third Normal Form)**: Sudah memenuhi 2NF, dan tidak ada ketergantungan transitif antar atribut non-kunci.",
                            'duration' => 30,
                            'url' => 'https://dev.mysql.com/doc/refman/8.0/en/',
                        ],
                    ],
                ],
                [
                    'title' => 'Bab 2 • Relasi Multi-Tabel, Foreign Key & Complex Query',
                    'description' => 'Mengeksekusi relasi One-to-Many, Many-to-Many, dan optimalisasi indeks pada MySQL.',
                    'materials' => [
                        [
                            'title' => 'Mastering SQL JOIN & Agregasi Data',
                            'type' => 'text',
                            'summary' => 'Praktik penggunaan INNER JOIN, LEFT OUTER JOIN, GROUP BY, dan HAVING.',
                            'content' => "## Panduan Query Multi-Tabel\n\nGunakan sintaks JOIN secara efisien dengan mengindeks foreign key yang bersangkutan guna menjaga performa database query di bawah 50 milidetik.",
                            'duration' => 25,
                            'url' => 'https://dev.mysql.com/doc/',
                        ],
                    ],
                ],
            ],
            'AIJ' => [
                [
                    'title' => 'Bab 1 • Alokasi IP Address & Subnetting VLSM',
                    'description' => 'Perhitungan subnetting berjenjang Variable Length Subnet Mask untuk efisiensi blok alamat IP.',
                    'materials' => [
                        [
                            'title' => 'Teknik Perhitungan Subnetting VLSM Terapan',
                            'type' => 'text',
                            'summary' => 'Menghitung kebutuhan host, netmask, wildcard mask, dan gateway pada topologi enterprise.',
                            'content' => "## Subnetting VLSM\n\nVLSM memungkinkan administrator jaringan membagi blok IP secara modular sesuai jumlah perangkat per divisi kantor tanpa membuang alamat IP berharga.",
                            'duration' => 35,
                            'url' => 'https://wiki.mikrotik.com/wiki/Manual:IP/Address',
                        ],
                    ],
                ],
                [
                    'title' => 'Bab 2 • Konfigurasi Virtual LAN & Inter-VLAN Routing',
                    'description' => 'Segmentasi broadcast domain menggunakan IEEE 802.1Q dan Router-on-a-Stick MikroTik.',
                    'materials' => [
                        [
                            'title' => 'Implementasi VLAN & Firewall Filter MikroTik',
                            'type' => 'text',
                            'summary' => 'Konfigurasi interface bridge, vlan tagging, dan keamanan filter rules.',
                            'content' => "## Konfigurasi VLAN MikroTik\n\nDengan memisahkan traffic siswa dan guru ke VLAN terpisah (VLAN 10 dan VLAN 20), keamanan jaringan dan efisiensi throughput meningkat drastis.",
                            'duration' => 40,
                            'url' => 'https://help.mikrotik.com/docs/display/ROS/VLAN',
                        ],
                    ],
                ],
            ],
            'PBO' => [
                [
                    'title' => 'Bab 1 • Fondasi Pemrograman Berorientasi Objek',
                    'description' => 'Memahami Class, Object, Encapsulation, Getter-Setter, dan Constructor.',
                    'materials' => [
                        [
                            'title' => 'Implementasi OOP Sesuai Standar Industri',
                            'type' => 'text',
                            'summary' => 'Membangun arsitektur perangkat lunak modular dengan prinsip enkapsulasi data.',
                            'content' => "## Pilar Pemrograman Berorientasi Objek\n\nOOP membantu software engineer merancang kode yang mudah dipelihara (maintainable) dan dapat digunakan kembali (reusable).",
                            'duration' => 30,
                            'url' => 'https://docs.oracle.com/javase/tutorial/java/concepts/',
                        ],
                    ],
                ],
            ],
        ];

        foreach ($assignments as $assignment) {
            $subjCode = $assignment->subject->code;
            $classroom = Classroom::updateOrCreate(
                ['teaching_assignment_id' => $assignment->id],
                [
                    'school_id' => $assignment->teacher->school_id,
                    'created_by' => $assignment->teacher_id,
                    'title' => $assignment->subject->name.' • '.$assignment->classGroup->name,
                    'code' => $assignment->subject->code.'-'.$assignment->classGroup->id,
                    'description' => 'Ruang pembelajaran interaktif '.$assignment->subject->name.' untuk kelas '.$assignment->classGroup->name.' SMK Pratama Kreatif Mandiri.',
                    'status' => 'published',
                    'published_at' => now(),
                ],
            );

            $chapters = $subjectSyllabus[$subjCode] ?? [
                [
                    'title' => 'Bab 1 • Konsep Dasar & Teori Terapan',
                    'description' => 'Pemahaman materi dasar '.$assignment->subject->name.' sesuai kompetensi kejuruan.',
                    'materials' => [
                        [
                            'title' => 'Pengantar Pembelajaran '.$assignment->subject->name,
                            'type' => 'text',
                            'summary' => 'Ringkasan kompetensi dasar dan tujuan instruksional mata pelajaran.',
                            'content' => "Selamat datang di kelas ".$assignment->subject->name." untuk ".$assignment->classGroup->name.".\n\nPelajari materi pokok, ikuti penugasan praktikum, dan aktif berdiskusi.",
                            'duration' => 20,
                            'url' => 'https://buku.kemdikbud.go.id/',
                        ],
                    ],
                ],
                [
                    'title' => 'Bab 2 • Studi Kasus & Praktik Industri',
                    'description' => 'Penerapan konsep melalui latihan studi kasus nyata di dunia kerja.',
                    'materials' => [
                        [
                            'title' => 'Latihan Studi Kasus '.$assignment->subject->name,
                            'type' => 'text',
                            'summary' => 'Petunjuk kerja studi kasus dan lembar kerja peserta didik.',
                            'content' => "Terapkan pemahaman Anda pada studi kasus berikut bersama kelompok kerja Anda.",
                            'duration' => 25,
                            'url' => 'https://buku.kemdikbud.go.id/',
                        ],
                    ],
                ],
            ];

            foreach ($chapters as $secIdx => $chapter) {
                $section = CourseSection::updateOrCreate(
                    ['classroom_id' => $classroom->id, 'position' => $secIdx + 1],
                    [
                        'title' => $chapter['title'],
                        'description' => $chapter['description'],
                        'is_published' => true,
                    ],
                );

                foreach ($chapter['materials'] as $matIdx => $mat) {
                    $material = LearningMaterial::updateOrCreate(
                        ['course_section_id' => $section->id, 'position' => $matIdx + 1],
                        [
                            'title' => $mat['title'],
                            'type' => $mat['type'],
                            'summary' => $mat['summary'],
                            'content' => $mat['content'],
                            'file_path' => $mat['file_path'] ?? null,
                            'original_name' => $mat['original_name'] ?? null,
                            'mime_type' => $mat['mime_type'] ?? null,
                            'file_size' => isset($mat['file_path']) && Storage::disk('public')->exists($mat['file_path']) ? Storage::disk('public')->size($mat['file_path']) : null,
                            'external_url' => $mat['url'] ?? null,
                            'duration_minutes' => $mat['duration'],
                            'is_preview' => $secIdx === 0 && $matIdx === 0,
                            'is_published' => true,
                            'published_at' => now(),
                        ],
                    );

                    // Mark completed for student in active class
                    if ((int) $assignment->class_group_id === (int) $studentClassId && $secIdx === 0) {
                        MaterialProgress::updateOrCreate(
                            ['learning_material_id' => $material->id, 'student_id' => $student->id],
                            [
                                'status' => 'completed',
                                'progress_percent' => 100,
                                'first_opened_at' => now()->subDays(3),
                                'last_opened_at' => now()->subDays(1),
                                'completed_at' => now()->subDays(1),
                            ],
                        );
                    }
                }
            }
        }
    }
}

