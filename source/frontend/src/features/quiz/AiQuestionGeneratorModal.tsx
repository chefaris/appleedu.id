import { useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Check,
  CheckCircle2,
  FileQuestion,
  FileText,
  Globe,
  HelpCircle,
  Lightbulb,
  Sliders,
  Sparkles,
  Target,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { quizApi } from './api'

interface GeneratedQuestion {
  type: string
  question: string
  explanation?: string
  default_points: number
  options: Array<{
    option_text: string
    is_correct: boolean
  }>
}

interface Props {
  isOpen: boolean
  onClose: () => void
  quizId: number
  defaultTopic?: string
  subjectName?: string
  onImported: () => void
}

export function AiQuestionGeneratorModal({
  isOpen,
  onClose,
  quizId,
  defaultTopic = '',
  subjectName,
  onImported,
}: Props) {
  // Mode Pembuatan Soal: 'prompt' (Instruksi Bebas Guru) atau 'standard' (Topik Silabus)
  const [mode, setMode] = useState<'prompt' | 'standard'>('prompt')

  // State Mode Prompt
  const [prompt, setPrompt] = useState(
    defaultTopic
      ? `Buatkan soal studi kasus HOTS tentang ${defaultTopic} yang relevan untuk siswa dengan pertanyaan analisis dan pembahasan solusinya.`
      : 'Buatkan 5 soal HOTS yang menuntut pemahaman konsep mendalam dan analisis studi kasus kontekstual beserta pembahasan detail.'
  )

  // State Mode Topik Standar
  const [topic, setTopic] = useState(defaultTopic || 'Materi Pokok Pembelajaran')
  const [context, setContext] = useState('')

  // Parameter Umum
  const [count, setCount] = useState<number>(5)
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [questionType, setQuestionType] = useState<'multiple_choice' | 'essay' | 'mixed'>('multiple_choice')

  const [generating, setGenerating] = useState(false)
  const [engineUsed, setEngineUsed] = useState<string>('')
  const [questions, setQuestions] = useState<GeneratedQuestion[]>([])
  const [selectedIndices, setSelectedIndices] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  if (!isOpen) return null

  // Preset Instruksi Cepat Universal untuk Semua Mata Pelajaran (Kurikulum Merdeka)
  const promptPresets = [
    {
      icon: Target,
      label: 'Penalaran Kritis (HOTS)',
      text: `Buatkan soal pilihan ganda HOTS (Higher Order Thinking Skills) level C4-C6 tentang ${topic || 'materi ini'}, tekankan analisis data, perbandingan solusi, dan evaluasi pemecahan masalah.`,
    },
    {
      icon: FileText,
      label: 'Soal Esai Uraian',
      text: `Buatkan soal esai / uraian mendalam tentang ${topic || 'materi ini'}, yang meminta siswa menguraikan argumen terstruktur, analisis kasus, serta sertakan rubrik pedoman penskoran bagi guru.`,
    },
    {
      icon: Globe,
      label: 'Studi Kasus Nyata',
      text: `Buatkan soal berbasis studi kasus atau fenomena kontekstual kehidupan sehari-hari yang relevan dengan materi ${topic || 'materi ini'}, untuk menguji penerapan konsep dalam situasi nyata.`,
    },
    {
      icon: BarChart3,
      label: 'Analisis & Masalah',
      text: `Buatkan soal yang menyajikan data, tabel, teks narasi, atau permasalahan tertentu tentang ${topic || 'materi ini'}, lalu minta siswa menganalisis akar penyebab dan menentukan solusi yang tepat.`,
    },
    {
      icon: BookOpenCheck,
      label: 'Konsep Dasar',
      text: `Buatkan soal pemahaman konsep fundamental, definisi istilah penting, serta prinsip-prinsip dasar pada materi ${topic || 'materi ini'} sesuai kurikulum merdeka.`,
    },
  ]

  const handleGenerate = async () => {
    if (mode === 'prompt' && !prompt.trim()) {
      setError('Masukkan instruksi prompt pembuatan soal terlebih dahulu.')
      return
    }
    if (mode === 'standard' && !topic.trim()) {
      setError('Masukkan topik atau materi pembelajaran.')
      return
    }

    setGenerating(true)
    setError(null)
    setQuestions([])
    setSelectedIndices([])
    setEngineUsed('')

    try {
      const res = await quizApi.teacher.generateAiQuestions({
        prompt: mode === 'prompt' ? prompt.trim() : undefined,
        topic: mode === 'standard' ? topic.trim() : (topic.trim() || defaultTopic),
        context: context.trim() || undefined,
        count,
        difficulty,
        question_type: questionType,
        subject_name: subjectName,
        mode,
      })

      const rawData = (res as any).data || res
      const generatedList = rawData.questions || []
      setQuestions(generatedList)
      setEngineUsed(rawData.engine || 'appleedu-ai')
      // Otomatis pilih semua soal
      setSelectedIndices(generatedList.map((_: any, i: number) => i))
    } catch (err: any) {
      console.error('AI question generation error:', err)
      setError(err?.message || 'Gagal menghasilkan draft soal dengan AI.')
    } finally {
      setGenerating(false)
    }
  }

  const toggleSelect = (index: number) => {
    setSelectedIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    )
  }

  const toggleSelectAll = () => {
    if (selectedIndices.length === questions.length) {
      setSelectedIndices([])
    } else {
      setSelectedIndices(questions.map((_, i) => i))
    }
  }

  const handleImport = async () => {
    const questionsToImport = questions.filter((_, idx) => selectedIndices.includes(idx))
    if (questionsToImport.length === 0) {
      setError('Pilih minimal 1 soal yang akan diimpor ke kuis.')
      return
    }

    setImporting(true)
    setError(null)

    try {
      await quizApi.teacher.bulkCreateQuestions(
        quizId,
        questionsToImport.map((q) => ({
          type: q.type,
          question: q.question,
          default_points: q.default_points,
          explanation: q.explanation,
          options: q.type === 'essay' ? [] : q.options,
        }))
      )
      onImported()
      onClose()
    } catch (err: any) {
      console.error('Import questions failed:', err)
      setError(err?.message || 'Gagal menyimpan soal ke dalam kuis.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col border border-slate-200">
        {/* Header Modal - AppleEdu Signature Blue Tone */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Sparkles size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  AI Question & Quiz Generator
                </h3>
                <span className="rounded-full bg-blue-100/80 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                  AppleEdu Intelligent AI
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Susun butir soal pilihan ganda maupun esai kurikulum cerdas berbasis prompt atau rujukan modul.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition cursor-pointer"
            title="Tutup dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Mode Switcher Tabs */}
          <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setMode('prompt')}
              className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                mode === 'prompt'
                  ? 'bg-white text-blue-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wand2 size={14} className="text-blue-600" />
              <span>Mode Prompt Instruksional</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('standard')}
              className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                mode === 'standard'
                  ? 'bg-white text-blue-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen size={14} className="text-slate-600" />
              <span>Mode Silabus & Topik</span>
            </button>
          </div>

          {/* Form Generator Parameters */}
          <Card className="p-4 sm:p-5 bg-slate-50/60 border-slate-200 space-y-4 shadow-2xs">
            {mode === 'prompt' ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-800">
                    Instruksi Pembuatan Soal (Prompt)
                  </label>
                  <span className="text-[11px] text-blue-600 font-semibold">
                    Bahasa Indonesia terstruktur
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Contoh: Buatkan 5 soal HOTS tentang siklus air dan pengaruhnya terhadap lingkungan sekitar. Sertakan studi kasus pemecahan masalah dan pembahasan detail..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-200 focus:outline-hidden"
                />

                {/* Preset Prompt Pills (Clean Apple-Grade Style) */}
                <div className="mt-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Preset Rekomendasi:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {promptPresets.map((preset, pIdx) => {
                      const Icon = preset.icon
                      return (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => {
                            setPrompt(preset.text)
                            if (preset.label.includes('Esai')) {
                              setQuestionType('essay')
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer shadow-2xs"
                        >
                          <Icon size={12} className="text-blue-600 shrink-0" />
                          <span>{preset.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Topik / Materi Pelajaran
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Contoh: Ekosistem & Rantai Makanan / Persamaan Kuadrat / Teks Eksplanasi..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-800">
                      Konteks / Rujukan Silabus & Modul
                    </label>
                    <span className="text-[11px] text-slate-400">
                      {context.length > 0 ? `${context.length} karakter` : 'Mendukung hingga ribuan kata'}
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    placeholder="Tempelkan teks materi bab, ringkasan modul PDF, poin-poin silabus, atau artikel pelajaran di sini. AI akan merumuskan soal yang mengacu langsung pada teks bacaan ini..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-hidden resize-y min-h-[90px]"
                  />
                </div>
              </div>
            )}

            {/* Parameter Bersama: Format Soal, Jumlah & Kesulitan */}
            <div className="grid gap-3 sm:grid-cols-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Format / Tipe Soal
                </label>
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden font-medium"
                >
                  <option value="multiple_choice">Pilihan Ganda (Opsi A–D)</option>
                  <option value="essay">Esai / Uraian (Dengan Rubrik)</option>
                  <option value="mixed">Campuran (Pilihan Ganda + Esai)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jumlah Soal
                </label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden font-medium"
                >
                  <option value={5}>5 Soal (Kuis Harian)</option>
                  <option value={10}>10 Soal (Latihan Bab)</option>
                  <option value={15}>15 Soal (Asesmen Formatif)</option>
                  <option value={20}>20 Soal (Ulangan Harian)</option>
                  <option value={25}>25 Soal (Try Out)</option>
                  <option value={30}>30 Soal (Ujian Tengah Semester)</option>
                  <option value={40}>40 Soal (Asesmen Sumatif Akhir)</option>
                  <option value={50}>50 Soal (Bank Soal Komprehensif)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tingkat Kesulitan & Bobot
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden font-medium"
                >
                  <option value="easy">Mudah (Dasar Konsep)</option>
                  <option value="medium">Sedang (Penerapan Kasus)</option>
                  <option value="hard">Tinggi (Analisis HOTS & Evaluasi)</option>
                </select>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <Button
                variant="primary"
                onClick={handleGenerate}
                disabled={generating || (mode === 'prompt' ? !prompt.trim() : !topic.trim())}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 font-bold shadow-xs cursor-pointer"
              >
                {generating ? (
                  <>Menyusun Soal Cerdas...</>
                ) : (
                  <>
                    <Sparkles size={15} />
                    Generate {count} Soal {questionType === 'essay' ? 'Esai' : questionType === 'mixed' ? 'Campuran' : 'AI'}
                  </>
                )}
              </Button>
            </div>
          </Card>

          {/* Pratinjau Hasil Soal */}
          {questions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Hasil Draft Soal AI
                  </span>
                  <Badge tone="blue" className="text-[10px] py-0 px-2 font-semibold">
                    {selectedIndices.length} dipilih dari {questions.length} soal
                  </Badge>
                  {engineUsed && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200">
                      Engine: {engineUsed}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                >
                  {selectedIndices.length === questions.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
                </button>
              </div>

              <div className="space-y-3">
                {questions.map((q, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border p-4 transition-all ${
                      selectedIndices.includes(idx)
                        ? 'border-blue-300 bg-blue-50/20 shadow-2xs'
                        : 'border-slate-200 bg-white opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={selectedIndices.includes(idx)}
                        onChange={() => toggleSelect(idx)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="grid h-5 w-5 place-items-center rounded bg-slate-900 text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-blue-700">
                            {q.default_points} Poin
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] uppercase font-bold ${
                              q.type === 'essay'
                                ? 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {q.type === 'essay' ? 'ESAI / URAIAN' : q.type.replace('_', ' ')}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                          {q.question}
                        </p>

                        {/* Konten Sesuai Tipe: Esai vs Pilihan Ganda */}
                        {q.type === 'essay' ? (
                          <div className="mt-3 rounded-xl border border-dashed border-blue-200 bg-blue-50/40 p-3 text-xs text-blue-900">
                            <span className="font-bold block mb-0.5">Lembar Jawaban Esai Siswa</span>
                            <span className="text-[11px] text-slate-600">
                              Siswa menjawab dengan mengetik uraian teks bebas. Penilaian dilakukan oleh guru berdasarkan rubrik penskoran di bawah.
                            </span>
                          </div>
                        ) : (
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            {q.options.map((opt, oIdx) => (
                              <div
                                key={oIdx}
                                className={`flex items-start gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                                  opt.is_correct
                                    ? 'bg-emerald-50/80 text-emerald-900 border border-emerald-300 font-semibold shadow-2xs'
                                    : 'bg-white text-slate-700 border border-slate-200'
                                }`}
                              >
                                <span className="font-mono text-[11px] font-bold text-slate-400 mt-0.5">
                                  {String.fromCharCode(65 + oIdx)}.
                                </span>
                                <span className="leading-snug break-words flex-1">{opt.option_text}</span>
                                {opt.is_correct && (
                                  <Check size={14} className="ml-auto text-emerald-600 shrink-0 font-bold mt-0.5" />
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Pembahasan Pedagogis / Rubrik Penskoran Guru */}
                        {q.explanation && (
                          <div className="mt-2.5 flex items-start gap-2 text-[11px] text-slate-700 bg-amber-50/60 p-2.5 rounded-lg border border-amber-200/90">
                            <Lightbulb size={14} className="text-amber-600 mt-0.5 shrink-0" />
                            <span className="leading-relaxed whitespace-pre-line">
                              <b className="font-bold text-amber-900">
                                {q.type === 'essay' ? 'Pedoman Penskoran & Rubrik Penilaian Guru:' : 'Pembahasan Pedagogis:'}
                              </b>{' '}
                              {q.explanation.replace(/^Pedoman Penskoran Guru:\s*/i, '')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
          <Button variant="secondary" onClick={onClose} disabled={importing}>
            Tutup
          </Button>

          {questions.length > 0 && (
            <Button
              variant="primary"
              onClick={handleImport}
              disabled={importing || selectedIndices.length === 0}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold gap-1.5"
            >
              {importing ? (
                <>Mengimpor Soal ke Kuis...</>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  Impor {selectedIndices.length} Soal ke Kuis
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
