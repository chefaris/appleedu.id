import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowLeft, BookCopy, CheckCircle2, Download, Edit2, FileQuestion, Plus, Send, Settings2, Trash2, UploadCloud, UsersRound, X } from 'lucide-react'
import { Link, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { quizApi, type AttemptSummary, type BankItem, type Quiz, type QuizQuestion } from '@/features/quiz/api'
import QuizImportModal from '@/features/quiz/QuizImportModal'
import { exportQuizQuestionsToExcel } from '@/features/quiz/quizExport'
import { toDatetimeLocalString, fromDatetimeLocalString } from '@/lib/time'

export default function TeacherQuizEditor() {
  const { id } = useParams()
  const quizId = Number(id)
  const [q, setQ] = useState<Quiz | null>(null)
  const [tab, setTab] = useState<'settings' | 'questions' | 'bank' | 'results'>('questions')
  const [bank, setBank] = useState<BankItem[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [confirmRegradeModal, setConfirmRegradeModal] = useState(false)
  const [regradedInfo, setRegradedInfo] = useState<string | null>(null)
  const [importModalOpen, setImportModalOpen] = useState(false)

  const [form, setForm] = useState({
    type: 'multiple_choice',
    question: '',
    explanation: '',
    points: 10,
    options: [
      { option_text: '', is_correct: true },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
    ],
  })

  async function load() {
    try {
      setQ((await quizApi.teacher.get(quizId)).data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat kuis.')
    }
  }

  useEffect(() => {
    void load()
  }, [quizId])

  useEffect(() => {
    if (tab === 'bank') {
      quizApi.teacher
        .bank()
        .then((r) => setBank(r.data))
        .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat bank soal.'))
    }
  }, [tab])

  function startEdit(qq: QuizQuestion, index: number) {
    setEditingQuestionId(qq.id)
    setEditingIndex(index + 1)
    const item = qq.bank_item ?? qq.bankItem
    if (!item) return

    const type = item.type
    let options = [
      { option_text: '', is_correct: true },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
    ]

    if (type === 'multiple_choice') {
      if (item.options && item.options.length > 0) {
        options = item.options.map((o) => ({
          option_text: o.option_text,
          is_correct: !!o.is_correct,
        }))
      }
    } else if (type === 'true_false') {
      if (item.options && item.options.length >= 2) {
        options = item.options.map((o) => ({
          option_text: o.option_text,
          is_correct: !!o.is_correct,
        }))
      } else {
        options = [
          { option_text: 'Benar', is_correct: true },
          { option_text: 'Salah', is_correct: false },
        ]
      }
    } else {
      options = []
    }

    setForm({
      type,
      question: item.question || '',
      explanation: item.explanation || '',
      points: Number(qq.points) || 10,
      options,
    })
  }

  function cancelEdit() {
    setEditingQuestionId(null)
    setEditingIndex(null)
    setForm({
      type: 'multiple_choice',
      question: '',
      explanation: '',
      points: 10,
      options: [
        { option_text: '', is_correct: true },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
      ],
    })
  }

  async function saveSettings() {
    if (!q) return
    if (q.opens_at && q.closes_at && new Date(q.closes_at) <= new Date(q.opens_at)) {
      setError('Waktu tutup kuis harus setelah waktu buka.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await quizApi.teacher.update(q.id, q)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan.')
    } finally {
      setSaving(false)
    }
  }

  function handleSaveQuestion() {
    if (!form.question.trim()) return
    if (editingQuestionId && (q?.attempts_count ?? 0) > 0) {
      setConfirmRegradeModal(true)
      return
    }
    void executeSave()
  }

  async function executeSave() {
    if (!form.question.trim()) return
    setSaving(true)
    setConfirmRegradeModal(false)
    try {
      const payload = {
        type: form.type,
        question: form.question,
        explanation: form.explanation,
        default_points: form.points,
        options: form.type === 'essay' ? [] : form.options,
      }

      if (editingQuestionId) {
        const res = await quizApi.teacher.updateQuestion(quizId, editingQuestionId, payload)
        cancelEdit()
        if (res.regraded_count && res.regraded_count > 0) {
          setRegradedInfo(
            `Soal berhasil diperbarui. Nilai dari ${res.regraded_count} siswa yang telah mengumpulkan telah dihitung ulang secara otomatis!`
          )
        } else {
          setRegradedInfo('Soal berhasil diperbarui.')
        }
      } else {
        await quizApi.teacher.createQuestion(quizId, payload)
        cancelEdit()
      }
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan soal.')
    } finally {
      setSaving(false)
    }
  }

  async function publish() {
    if (!q) return
    try {
      await quizApi.teacher.publish(q.id, q.status !== 'published')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengubah status.')
    }
  }

  if (!q)
    return (
      <AppShell title="Pengelola Kuis">
        <Card className="h-52 animate-pulse bg-slate-100" />
      </AppShell>
    )

  const qs = q.questions ?? []

  return (
    <AppShell title="Pengelola Kuis">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-500" to="/quiz">
            <ArrowLeft size={14} />
            Kuis & Ujian
          </Link>
          <h2 className="text-2xl font-semibold tracking-tight">{q.title}</h2>
          <p className="mt-1 text-sm text-slate-500">{q.classroom?.title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => void exportQuizQuestionsToExcel(q)}
            disabled={!q.questions?.length}
            className="gap-1.5 text-xs"
          >
            <Download size={14} />
            <span>Ekspor Soal</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => setImportModalOpen(true)}
            className="gap-1.5 text-xs text-blue-700 bg-blue-50/50 border-blue-200 hover:bg-blue-100/60"
          >
            <UploadCloud size={14} />
            <span>Impor Soal</span>
          </Button>
          <Badge tone={q.status === 'published' ? 'green' : 'amber'}>{q.status === 'published' ? 'Dipublikasikan' : 'Draf'}</Badge>
          <Button onClick={publish} variant={q.status === 'published' ? 'secondary' : 'dark'}>
            <Send size={15} />
            {q.status === 'published' ? 'Tarik publikasi' : 'Publikasikan kuis'}
          </Button>
        </div>
      </div>

      {error && <Alert text={error} />}

      {regradedInfo && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{regradedInfo}</span>
          </div>
          <button
            type="button"
            onClick={() => setRegradedInfo(null)}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 ml-4 px-2 py-1 rounded-md hover:bg-emerald-100/60"
          >
            ✕ Tutup
          </button>
        </div>
      )}

      <div className="mb-6 flex gap-2 overflow-x-auto">
        {(
          [
            ['questions', 'Soal', FileQuestion],
            ['bank', 'Bank Soal', BookCopy],
            ['settings', 'Pengaturan', Settings2],
            ['results', 'Hasil', UsersRound],
          ] as const
        ).map(([k, l, I]) => (
          <Button key={k} variant={tab === k ? 'dark' : 'secondary'} onClick={() => setTab(k)}>
            <I size={15} />
            {l}
          </Button>
        ))}
      </div>

      {tab === 'settings' && (
        <Card className="p-6">
          <h3 className="font-semibold">Pengaturan ujian</h3>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Judul">
              <input className="input" value={q.title} onChange={(e) => setQ({ ...q, title: e.target.value })} />
            </Field>
            <Field label="Batas waktu (menit)">
              <input
                className="input"
                type="number"
                value={q.time_limit_minutes}
                onChange={(e) => setQ({ ...q, time_limit_minutes: Number(e.target.value) })}
              />
            </Field>
            <Field label="Maksimal pengerjaan">
              <input
                className="input"
                type="number"
                value={q.max_attempts}
                onChange={(e) => setQ({ ...q, max_attempts: Number(e.target.value) })}
              />
            </Field>
            <Field label="Nilai kelulusan (%)">
              <input
                className="input"
                type="number"
                value={q.passing_score}
                onChange={(e) => setQ({ ...q, passing_score: Number(e.target.value) })}
              />
            </Field>
            <Field label="Kebijakan hasil">
              <select
                className="input"
                value={q.result_policy}
                onChange={(e) => setQ({ ...q, result_policy: e.target.value as Quiz['result_policy'] })}
              >
                <option value="immediately">Langsung setelah dinilai</option>
                <option value="after_close">Setelah kuis ditutup</option>
                <option value="manual">Dibuka guru</option>
              </select>
            </Field>
            <Field label="Buka pada (opsional)">
              <input
                className="input"
                type="datetime-local"
                value={toDatetimeLocalString(q.opens_at)}
                onChange={(e) => setQ({ ...q, opens_at: fromDatetimeLocalString(e.target.value) })}
              />
            </Field>
            <Field label="Tutup pada (opsional)">
              <input
                className="input"
                type="datetime-local"
                value={toDatetimeLocalString(q.closes_at)}
                onChange={(e) => setQ({ ...q, closes_at: fromDatetimeLocalString(e.target.value) })}
              />
            </Field>
            <Field label="Randomisasi">
              <div className="flex h-11 items-center gap-4 rounded-xl border border-slate-200 px-3 text-sm">
                <label>
                  <input
                    type="checkbox"
                    checked={q.shuffle_questions}
                    onChange={(e) => setQ({ ...q, shuffle_questions: e.target.checked })}
                  />{' '}
                  Soal
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={q.shuffle_options}
                    onChange={(e) => setQ({ ...q, shuffle_options: e.target.checked })}
                  />{' '}
                  Opsi
                </label>
              </div>
            </Field>
          </div>
          <Field label="Instruksi">
            <textarea
              className="mt-1 min-h-28 w-full rounded-xl border border-slate-200 p-3 text-sm"
              value={q.instructions ?? ''}
              onChange={(e) => setQ({ ...q, instructions: e.target.value })}
            />
          </Field>
          <div className="mt-5 flex justify-end">
            <Button disabled={saving} onClick={saveSettings}>
              {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
            </Button>
          </div>
        </Card>
      )}

      {tab === 'questions' && (
        <div className="grid gap-6 xl:grid-cols-[1fr_390px]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-2.5">
              <span className="text-xs font-semibold text-slate-700">
                Daftar Soal ({qs.length} butir)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setImportModalOpen(true)}
                  className="gap-1.5 text-xs text-blue-700 bg-white border-blue-200 hover:bg-blue-50 shadow-2xs"
                >
                  <UploadCloud size={13} />
                  <span>Impor Excel</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void exportQuizQuestionsToExcel(q)}
                  disabled={qs.length === 0}
                  className="gap-1.5 text-xs bg-white shadow-2xs"
                >
                  <Download size={13} />
                  <span>Ekspor Excel</span>
                </Button>
              </div>
            </div>

            {qs.length === 0 && (
              <Card className="p-8 text-center text-sm text-slate-500">
                Belum ada soal. Tambahkan soal pertama dari panel kanan atau impor langsung dari file Excel.
              </Card>
            )}
            {qs.map((qq, i) => {
              const item = qq.bank_item ?? qq.bankItem
              const isEditing = editingQuestionId === qq.id
              return (
                <Card
                  key={qq.id}
                  className={`p-5 transition-all ${
                    isEditing ? 'border-blue-400 bg-blue-50/20 ring-2 ring-blue-500/30 shadow-sm' : ''
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xs font-bold text-white transition-colors ${
                        isEditing ? 'bg-blue-600' : 'bg-slate-950'
                      }`}
                    >
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={isEditing ? 'blue' : 'slate'}>{item?.type.replace('_', ' ')}</Badge>
                        <span className="text-xs font-semibold text-blue-700">{Number(qq.points)} poin</span>
                        {isEditing && (
                          <Badge tone="blue" className="animate-pulse">
                            Sedang diedit
                          </Badge>
                        )}
                      </div>
                      <p className="mt-3 text-sm font-medium leading-6">{item?.question}</p>
                      {item?.options?.length ? (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {item.options.map((o) => (
                            <div
                              key={o.id}
                              className={`rounded-xl border px-3 py-2 text-xs transition-colors ${
                                o.is_correct
                                  ? 'border-emerald-200 bg-emerald-50 font-medium text-emerald-700'
                                  : 'border-slate-200 bg-slate-50 text-slate-600'
                              }`}
                            >
                              {o.option_text}
                              {o.is_correct && ' ✓'}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant={isEditing ? 'dark' : 'secondary'}
                        size="sm"
                        onClick={() => (isEditing ? cancelEdit() : startEdit(qq, i))}
                        className="gap-1.5 text-xs"
                      >
                        <Edit2 size={13} />
                        <span>{isEditing ? 'Batal' : 'Edit'}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={async () => {
                          if (confirm('Hapus soal ini dari kuis?')) {
                            await quizApi.teacher.removeQuestion(quizId, qq.id)
                            if (editingQuestionId === qq.id) cancelEdit()
                            await load()
                          }
                        }}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>

          <Card className="h-fit p-5 xl:sticky xl:top-28">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                {editingQuestionId ? <Edit2 size={17} className="text-blue-600" /> : <Plus size={17} />}
                {editingQuestionId ? `Edit Soal #${editingIndex}` : 'Tambah soal'}
              </h3>
              {editingQuestionId && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={cancelEdit}
                  className="h-7 gap-1 px-2 text-xs text-slate-500 hover:text-slate-800"
                >
                  <X size={13} />
                  Batal
                </Button>
              )}
            </div>

            <div className="mt-4 space-y-4">
              <Field label="Tipe soal">
                <select
                  className="input"
                  value={form.type}
                  onChange={(e) => {
                    const type = e.target.value
                    setForm((v) => ({
                      ...v,
                      type,
                      options:
                        type === 'true_false'
                          ? [
                              { option_text: 'Benar', is_correct: true },
                              { option_text: 'Salah', is_correct: false },
                            ]
                          : type === 'essay'
                            ? []
                            : [
                                { option_text: '', is_correct: true },
                                { option_text: '', is_correct: false },
                                { option_text: '', is_correct: false },
                                { option_text: '', is_correct: false },
                              ],
                    }))
                  }}
                >
                  <option value="multiple_choice">Pilihan ganda</option>
                  <option value="true_false">Benar / Salah</option>
                  <option value="essay">Uraian</option>
                </select>
              </Field>

              <Field label="Pertanyaan">
                <textarea
                  className="min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none"
                  value={form.question}
                  placeholder="Tuliskan pertanyaan soal..."
                  onChange={(e) => setForm((v) => ({ ...v, question: e.target.value }))}
                />
              </Field>

              <Field label="Poin">
                <input
                  className="input"
                  type="number"
                  value={form.points}
                  onChange={(e) => setForm((v) => ({ ...v, points: Number(e.target.value) }))}
                />
              </Field>

              {form.type === 'multiple_choice' && (
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-500">Pilihan Jawaban (Pilih Kunci)</span>
                  {form.options.map((o, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correct"
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500"
                        checked={o.is_correct}
                        onChange={() =>
                          setForm((v) => ({
                            ...v,
                            options: v.options.map((x, j) => ({ ...x, is_correct: j === i })),
                          }))
                        }
                      />
                      <input
                        className="input"
                        placeholder={`Opsi ${String.fromCharCode(65 + i)}`}
                        value={o.option_text}
                        onChange={(e) =>
                          setForm((v) => ({
                            ...v,
                            options: v.options.map((x, j) => (j === i ? { ...x, option_text: e.target.value } : x)),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              {form.type === 'true_false' && (
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-500">Kunci Jawaban</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setForm((v) => ({
                          ...v,
                          options: [
                            { option_text: 'Benar', is_correct: true },
                            { option_text: 'Salah', is_correct: false },
                          ],
                        }))
                      }
                      className={`rounded-xl border p-3 text-xs font-semibold transition-all ${
                        form.options[0]?.is_correct
                          ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Benar ✓
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((v) => ({
                          ...v,
                          options: [
                            { option_text: 'Benar', is_correct: false },
                            { option_text: 'Salah', is_correct: true },
                          ],
                        }))
                      }
                      className={`rounded-xl border p-3 text-xs font-semibold transition-all ${
                        form.options[1]?.is_correct
                          ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Salah ✓
                    </button>
                  </div>
                </div>
              )}


              <Button
                className="w-full"
                variant={editingQuestionId ? 'dark' : 'primary'}
                disabled={saving}
                onClick={handleSaveQuestion}
              >
                {editingQuestionId ? <CheckCircle2 size={15} /> : <Plus size={15} />}
                {saving ? 'Menyimpan...' : editingQuestionId ? 'Simpan Perubahan Soal' : 'Tambahkan ke kuis'}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {tab === 'bank' && (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <h3 className="font-semibold">Bank Soal Saya</h3>
            <p className="mt-1 text-xs text-slate-500">Semua soal yang pernah dibuat tersimpan di sini dan dapat digunakan ulang.</p>
          </div>
          <div className="divide-y divide-slate-100">
            {bank.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">Bank soal masih kosong.</p>
            ) : (
              bank.map((item) => (
                <div key={item.id} className="flex flex-wrap items-start gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex gap-2">
                      <Badge>{item.type.replace('_', ' ')}</Badge>
                      <span className="text-xs font-semibold text-blue-700">{Number(item.default_points)} poin</span>
                    </div>
                    <p className="mt-2 text-sm font-medium leading-6">{item.question}</p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await quizApi.teacher.addFromBank(quizId, item.id, Number(item.default_points))
                        setTab('questions')
                        await load()
                      } catch (e) {
                        setError(e instanceof Error ? e.message : 'Soal sudah ada di kuis atau gagal ditambahkan.')
                      }
                    }}
                  >
                    <Plus size={14} />
                    Tambahkan
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === 'results' && <Results quizId={quizId} />}

      {confirmRegradeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">Konfirmasi Pembaruan Soal</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Ujian ini sudah memiliki riwayat pengerjaan siswa.
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs text-amber-900 space-y-2">
              <p className="font-semibold flex items-center gap-1.5 text-amber-950">
                ⚠️ Terdapat {q?.attempts_count ?? 0} pengerjaan siswa yang sudah terekam
              </p>
              <p className="leading-relaxed text-amber-900/90">
                Jika Anda merevisi <strong>kunci jawaban</strong> atau <strong>bobot poin</strong>, sistem akan secara otomatis <strong>menghitung ulang (*re-grade*)</strong> nilai seluruh siswa yang telah mengumpulkan agar nilai akhir di Buku Nilai (Gradebook) tetap adil dan sinkron.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setConfirmRegradeModal(false)}
                disabled={saving}
              >
                Batal
              </Button>
              <Button
                variant="dark"
                onClick={() => void executeSave()}
                disabled={saving}
                className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <CheckCircle2 size={15} />
                {saving ? 'Memproses...' : 'Ya, Simpan & Hitung Ulang Nilai'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <QuizImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        quizId={quizId}
        onImported={async (count) => {
          await load()
          setRegradedInfo(`Berhasil mengimpor ${count} butir soal ke dalam kuis!`)
        }}
      />

      <style>{`.input{height:44px;width:100%;border:1px solid #e2e8f0;border-radius:12px;padding:0 12px;font-size:14px;background:white}`}</style>
    </AppShell>
  )
}
function Results({quizId}:{quizId:number}){
 const[items,setItems]=useState<AttemptSummary[]>([])
 const[error,setError]=useState('')
 useEffect(()=>{
  let active=true
  quizApi.teacher.attempts(quizId).then(r=>{if(active)setItems(r.data)}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Gagal memuat hasil pengerjaan.')})
  return()=>{active=false}
 },[quizId])
 return <Card className="overflow-hidden">
  <div className="border-b border-slate-100 p-5"><h3 className="font-semibold">Pengerjaan siswa</h3></div>
  {error&&<p role="alert" className="m-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
  <div className="divide-y divide-slate-100">{items.length===0?<p className="p-6 text-sm text-slate-500">{error?'Hasil pengerjaan belum dapat dimuat.':'Belum ada siswa yang mengerjakan.'}</p>:items.map(attempt=><div key={attempt.id} className="flex flex-wrap items-center gap-4 p-4"><div className="min-w-0 flex-1"><p className="font-medium">{attempt.student?.name}</p><p className="text-xs text-slate-500">Pengerjaan ke-{attempt.attempt_no} • {attemptStatus(attempt.status)}</p></div><div className="text-right"><p className="font-semibold">{attempt.total_score??'—'}</p><p className="text-[10px] text-slate-400">skor</p></div><Link to={`/teacher/quiz-attempts/${attempt.id}`}><Button variant="secondary">Periksa</Button></Link></div>)}</div>
 </Card>
}

function attemptStatus(status:string){
 const labels:Record<string,string>={in_progress:'Sedang dikerjakan',submitted:'Terkumpul',graded:'Sudah dinilai',expired:'Waktu habis'}
 return labels[status]??status
}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500">{label}</span>{children}</label>}function Alert({text}:{text:string}){return <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{text}</div>}
