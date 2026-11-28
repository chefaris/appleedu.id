import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  History,
  MessageCircle,
  Phone,
  Send,
  Settings,
  Users,
  X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { WhatsAppGatewaySettingsCard } from './WhatsAppGatewaySettingsCard'
import {
  whatsappApi,
  type WhatsAppClassGroup,
  type WhatsAppLogItem,
  type WhatsAppOptionsResponse,
  type WhatsAppRecipient,
  type WhatsAppSendResult,
  type WhatsAppTemplate,
} from './api'

interface Props {
  initialClassGroupId?: number
}

export function WhatsAppBroadcastPanel({ initialClassGroupId }: Props) {
  const [activeSubTab, setActiveSubTab] = useState<'composer' | 'logs'>('composer')
  const [options, setOptions] = useState<WhatsAppOptionsResponse | null>(null)
  const [loadingOptions, setLoadingOptions] = useState(true)

  const [selectedClassId, setSelectedClassId] = useState<number | undefined>(initialClassGroupId)
  const [recipients, setRecipients] = useState<WhatsAppRecipient[]>([])
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([])
  const [loadingRecipients, setLoadingRecipients] = useState(false)

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('attendance_absent')
  const [messageType, setMessageType] = useState<string>('attendance')
  const [messageBody, setMessageBody] = useState<string>('')

  const [sending, setSending] = useState(false)
  const [sendSuccess, setSendSuccess] = useState<string | null>(null)
  const [sendResults, setSendResults] = useState<WhatsAppSendResult[]>([])
  const [sendError, setSendError] = useState<string | null>(null)

  const [logs, setLogs] = useState<WhatsAppLogItem[]>([])
  const [loadingLogs, setLoadingLogs] = useState(false)
  const [showGatewayConfig, setShowGatewayConfig] = useState(false)

  // Sync selectedClassId whenever parent initialClassGroupId changes
  useEffect(() => {
    if (initialClassGroupId) {
      setSelectedClassId(initialClassGroupId)
    }
  }, [initialClassGroupId])

  // Load options (class groups & templates)
  useEffect(() => {
    let active = true
    whatsappApi
      .getOptions()
      .then((res) => {
        if (!active) return
        setOptions(res)
        if (!selectedClassId && res.class_groups.length > 0) {
          setSelectedClassId(res.class_groups[0].id)
        }
        if (res.templates.length > 0) {
          const defaultTpl = res.templates[0]
          setSelectedTemplateId(defaultTpl.id)
          setMessageBody(defaultTpl.body)
        }
      })
      .catch((err) => {
        console.error('Failed to load WhatsApp options:', err)
      })
      .finally(() => {
        if (active) setLoadingOptions(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Load recipients when selectedClassId changes
  useEffect(() => {
    if (!selectedClassId) {
      setRecipients([])
      setSelectedStudentIds([])
      return
    }

    let active = true
    setLoadingRecipients(true)
    whatsappApi
      .getRecipients(selectedClassId)
      .then((res) => {
        if (!active) return
        setRecipients(res.recipients)
        // Auto select students with valid phone
        const validIds = res.recipients.filter((r) => r.has_valid_phone).map((r) => r.student_id)
        setSelectedStudentIds(validIds)
      })
      .catch((err) => {
        console.error('Failed to load recipients:', err)
        setRecipients([])
        setSelectedStudentIds([])
      })
      .finally(() => {
        if (active) setLoadingRecipients(false)
      })

    return () => {
      active = false
    }
  }, [selectedClassId])

  // Change template handler
  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId)
    const tpl = options?.templates.find((t) => t.id === templateId)
    if (tpl) {
      setMessageBody(tpl.body)
      if (templateId.includes('attendance')) setMessageType('attendance')
      else if (templateId.includes('assignment')) setMessageType('assignment_reminder')
      else if (templateId.includes('cbt')) setMessageType('cbt_announcement')
      else setMessageType('school_announcement')
    }
  }

  // Toggle select student
  const toggleStudent = (id: number) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  // Select all valid
  const selectAllValid = () => {
    const valid = recipients.filter((r) => r.has_valid_phone).map((r) => r.student_id)
    if (selectedStudentIds.length === valid.length) {
      setSelectedStudentIds([])
    } else {
      setSelectedStudentIds(valid)
    }
  }

  // Send Broadcast
  const handleSend = async () => {
    const targetRecipients = recipients
      .filter((r) => selectedStudentIds.includes(r.student_id) && r.phone)
      .map((r) => ({
        student_name: r.student_name,
        parent_name: r.parent_name,
        phone: r.phone!,
      }))

    if (targetRecipients.length === 0) {
      setSendError('Pilih setidaknya 1 siswa yang memiliki nomor telepon wali murid valid.')
      return
    }

    if (!messageBody.trim()) {
      setSendError('Teks pesan notifikasi tidak boleh kosong.')
      return
    }

    setSending(true)
    setSendError(null)
    setSendSuccess(null)
    setSendResults([])

    try {
      const res = await whatsappApi.sendBroadcast({
        recipients: targetRecipients,
        message_type: messageType,
        message_body: messageBody,
      })

      setSendSuccess(
        `Berhasil memproses notifikasi WhatsApp untuk ${res.total_processed} wali murid!`
      )
      setSendResults(res.results)
    } catch (err: any) {
      console.error('Failed to send broadcast:', err)
      setSendError(err?.message || 'Gagal memproses pengiriman notifikasi WhatsApp.')
    } finally {
      setSending(false)
    }
  }

  // Load logs
  const handleOpenLogs = async () => {
    setActiveSubTab('logs')
    setLoadingLogs(true)
    try {
      const res = await whatsappApi.getLogs()
      setLogs(res.logs)
    } catch (err) {
      console.error('Failed to load logs:', err)
    } finally {
      setLoadingLogs(false)
    }
  }

  if (loadingOptions) {
    return <Card className="h-64 animate-pulse bg-slate-100 p-6" />
  }

  return (
    <div className="space-y-3">
      {/* Sub-Header Bar: Judul & Toggle Mode */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-600 text-white shadow-2xs">
            <MessageCircle size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-none">
              Pusat Notifikasi & Siaran WhatsApp Resmi
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              Kirimkan pengumuman, pengingat tugas, atau absensi langsung ke WhatsApp wali murid.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveSubTab('composer')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                activeSubTab === 'composer'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Send size={12} />
              <span>Kirim Pesan</span>
            </button>
            <button
              type="button"
              onClick={handleOpenLogs}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                activeSubTab === 'logs'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History size={12} />
              <span>Riwayat Siaran</span>
            </button>
          </div>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => setShowGatewayConfig(true)}
            className="h-8 text-xs font-semibold gap-1.5 text-slate-700 bg-white border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs"
            title="Buka Pengaturan WhatsApp Gateway Resmi"
          >
            <Settings size={13} className="text-emerald-600" />
            <span className="hidden sm:inline">Pengaturan Gateway</span>
          </Button>
        </div>
      </div>

      {/* Modal Pengaturan Gateway WhatsApp */}
      {showGatewayConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowGatewayConfig(false)}
              className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition cursor-pointer"
            >
              <X size={16} />
            </button>
            <WhatsAppGatewaySettingsCard
              isModal
              onSaved={() => {
                whatsappApi.getOptions().then(setOptions).catch(console.error)
              }}
            />
          </div>
        </div>
      )}

      {activeSubTab === 'composer' ? (
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          {/* Left Column: Target Rombel & Daftar Penerima */}
          <Card className="p-4 border border-slate-200/90 shadow-2xs">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rombel / Kelas Target
                </label>
                <select
                  value={selectedClassId || ''}
                  onChange={(e) => setSelectedClassId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500 h-9 bg-white shadow-2xs"
                >
                  {options?.class_groups.map((cg) => (
                    <option key={cg.id} value={cg.id}>
                      {cg.name} (Tingkat {cg.grade_level})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs font-bold text-slate-800">
                  Penerima: {selectedStudentIds.length} dari {recipients.length} Siswa
                </span>
                <button
                  type="button"
                  onClick={selectAllValid}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition"
                >
                  {selectedStudentIds.length === recipients.filter((r) => r.has_valid_phone).length
                    ? 'Batal Pilih Semua'
                    : 'Pilih Semua Kontak Valid'}
                </button>
              </div>

              {loadingRecipients ? (
                <div className="space-y-2 py-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                  ))}
                </div>
              ) : recipients.length ? (
                <div className="max-h-[290px] overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100">
                  {recipients.map((r) => (
                    <div
                      key={r.student_id}
                      onClick={() => r.has_valid_phone && toggleStudent(r.student_id)}
                      className={`flex items-center justify-between p-2.5 rounded-xl transition cursor-pointer ${
                        selectedStudentIds.includes(r.student_id)
                          ? 'bg-emerald-50/80 border border-emerald-200 shadow-2xs'
                          : 'hover:bg-slate-50 border border-transparent'
                      } ${!r.has_valid_phone ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(r.student_id)}
                          disabled={!r.has_valid_phone}
                          onChange={() => {}}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {r.student_name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            Wali: {r.parent_name}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-2">
                        {r.has_valid_phone ? (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-700">
                            <Phone size={10} className="text-emerald-600" />
                            {r.phone}
                          </span>
                        ) : (
                          <span className="rounded bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-600">
                            No. Kosong
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-500">
                  Tidak ada siswa dalam rombel ini.
                </div>
              )}
            </div>
          </Card>

          {/* Right Column: Template & Message Composer */}
          <Card className="p-4 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Template Pesan
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500 h-9 bg-white shadow-2xs"
                >
                  {options?.templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Isi Pesan Notifikasi (Dapat Disesuaikan)
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Tag: {'{student_name}'}, {'{parent_name}'}
                  </span>
                </div>
                <textarea
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  rows={5}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs leading-relaxed font-mono outline-none focus:border-emerald-500 resize-none bg-slate-50/50"
                  placeholder="Tulis pesan untuk orang tua siswa..."
                />
              </div>

              {sendError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{sendError}</span>
                </div>
              )}

              {sendSuccess && (
                <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-2.5 text-xs text-emerald-800">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                    <span>{sendSuccess}</span>
                  </div>

                  {sendResults.length > 0 && (
                    <div className="pt-2 border-t border-emerald-200/60 max-h-32 overflow-y-auto space-y-1">
                      <p className="text-[10px] font-bold text-slate-700">
                        Link WhatsApp Langsung (1-Click wa.me):
                      </p>
                      {sendResults.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg bg-white p-1.5 border border-emerald-100"
                        >
                          <span className="font-semibold text-slate-900 truncate text-[11px]">
                            {item.student_name} ({item.recipient_phone})
                          </span>
                          <a
                            href={item.wa_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 transition"
                          >
                            Buka WA <ExternalLink size={10} />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-3">
              <Button
                variant="primary"
                onClick={handleSend}
                disabled={sending || selectedStudentIds.length === 0}
                className="w-full h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 shadow-2xs"
              >
                {sending ? (
                  <>Memproses Pengiriman...</>
                ) : (
                  <>
                    <Send size={14} className="mr-1.5" />
                    Kirim Siaran ke {selectedStudentIds.length} Wali Murid
                  </>
                )}
              </Button>
            </div>
          </Card>
        </div>
      ) : (
        /* Logs Tab */
        <Card className="p-4 border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <span className="text-xs font-bold text-slate-800">Riwayat Pengiriman Siaran WhatsApp</span>
            <Button size="sm" variant="secondary" onClick={handleOpenLogs} className="h-7 text-xs">
              Segarkan
            </Button>
          </div>

          {loadingLogs ? (
            <div className="space-y-2 py-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-10 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : logs.length ? (
            <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-100 text-xs">
              {logs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{log.recipient_name} ({log.recipient_phone})</p>
                    <p className="text-[11px] text-slate-500 truncate">{log.message_body}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge tone={log.status === 'sent' ? 'green' : 'amber'}>
                      {log.status === 'sent' ? 'Terkirim' : 'Pending'}
                    </Badge>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {log.created_at ? new Date(log.created_at).toLocaleDateString('id-ID') : '—'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">
              Belum ada riwayat pengiriman siaran WhatsApp.
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
