import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  QrCode,
  School,
  Settings2,
  Sliders,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  X,
} from 'lucide-react'
import { Button, Card, Input } from '@/components/ui'
import { gradeApi, type ReportCardTemplateConfig } from './api'

interface ReportCardConfigModalProps {
  isOpen: boolean
  onClose: () => void
  onSaved?: () => void
}

export const DEFAULT_REPORT_CARD_CONFIG: ReportCardTemplateConfig = {
  institution_header: 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA • DINAS PENDIDIKAN',
  school_name: 'SMK PRATAMA KREATIF MANDIRI',
  school_subtext: 'Kurikulum Merdeka • Terakreditasi A • NPSN: 20262027',
  school_address: 'Jl. Raya Pendidikan No. 45, Jakarta • Telp: (021) 7890123 • Email: info@pratama.sch.id',
  report_title: 'LAPORAN HASIL EVALUASI BELAJAR SISWA (RAPOR AKADEMIK)',
  curriculum_name: 'Kurikulum Merdeka',
  report_city: 'Jakarta',
  report_date: '',
  principal_name: 'Dr. H. Ahmad Pratama, M.Pd.',
  principal_nip: '19710315 199802 1 002',
  curriculum_director_name: 'Dra. Hj. Siti Nurhaliza, M.Pd.',
  curriculum_director_nip: '19780512 200312 2 004',
  passing_grade_standard: 75,
  show_kkm: true,
  show_predicate: true,
  show_competency: true,
  show_attendance: true,
  show_qr_validation: true,
  watermark_text: 'Dokumen resmi diterbitkan melalui portal appleEdu Academic Management System.',
  logo_url: null,
  preset: 'merdeka',
}

export default function ReportCardConfigModal({
  isOpen,
  onClose,
  onSaved,
}: ReportCardConfigModalProps) {
  const [config, setConfig] = useState<ReportCardTemplateConfig>(DEFAULT_REPORT_CARD_CONFIG)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [activeTab, setActiveTab] = useState<'kop' | 'pejabat' | 'format' | 'preset'>('kop')

  useEffect(() => {
    if (!isOpen) return
    setLoading(true)
    setError('')
    setSuccess('')
    gradeApi.template
      .get()
      .then((res) => {
        if (res.data) setConfig((prev) => ({ ...prev, ...res.data }))
      })
      .catch((err) => {
        console.error('Failed to load report template:', err)
      })
      .finally(() => setLoading(false))
  }, [isOpen])

  if (!isOpen) return null

  function update<K extends keyof ReportCardTemplateConfig>(key: K, val: ReportCardTemplateConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: val }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await gradeApi.template.update(config)
      setSuccess('Pengaturan blangko rapor berhasil disimpan & diterapkan!')
      if (onSaved) onSaved()
      setTimeout(() => {
        onClose()
      }, 1200)
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan pengaturan blangko rapor.')
    } finally {
      setSaving(false)
    }
  }

  function applyPreset(presetType: 'merdeka' | 'vokasi' | 'ringkas') {
    if (presetType === 'merdeka') {
      setConfig((prev) => ({
        ...prev,
        preset: 'merdeka',
        curriculum_name: 'Kurikulum Merdeka',
        report_title: 'LAPORAN HASIL EVALUASI BELAJAR SISWA (RAPOR AKADEMIK)',
        show_kkm: true,
        show_predicate: true,
        show_competency: true,
        show_qr_validation: true,
      }))
    } else if (presetType === 'vokasi') {
      setConfig((prev) => ({
        ...prev,
        preset: 'vokasi',
        curriculum_name: 'Kurikulum Merdeka SMK Kejuruan',
        report_title: 'LAPORAN CAPAIAN KOMPETENSI KEJURUAN & RAPOR AKADEMIK',
        show_kkm: true,
        show_predicate: true,
        show_competency: true,
        show_qr_validation: true,
      }))
    } else if (presetType === 'ringkas') {
      setConfig((prev) => ({
        ...prev,
        preset: 'ringkas',
        curriculum_name: 'Evaluasi Pembelajaran Terpadu',
        report_title: 'LEMBAR HASIL EVALUASI AKADEMIK SISIPAN (PTS/PAS)',
        show_kkm: true,
        show_predicate: true,
        show_competency: false,
        show_qr_validation: false,
      }))
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 p-4 sm:p-6 backdrop-blur-xs flex justify-center items-start">
      <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-6 sm:my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Settings2 size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Pengaturan Blangko & Format Rapor Resmi
              </h3>
              <p className="text-xs text-slate-500">
                Kustomisasi kop dinas, nama pejabat, tanda tangan, dan format cetak PDF.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigasi */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 px-6 pt-3 bg-white overflow-x-auto">
          {[
            ['kop', 'Kop & Identitas', School],
            ['pejabat', 'Pejabat & Tanggal', UserCheck],
            ['format', 'Tampilan Nilai', Sliders],
            ['preset', 'Pilihan Preset', Sparkles],
          ].map(([id, label, Icon]: any) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition ${
                activeTab === id
                  ? 'border-blue-600 text-blue-700 bg-blue-50/50'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* TAB 1: KOP SURAT */}
          {activeTab === 'kop' && (
            <div className="space-y-3.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                <label className="block text-xs font-bold text-slate-700 mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon size={14} className="text-blue-600" />
                    Logo Resmi Sekolah / Instansi
                  </span>
                  {config.logo_url && (
                    <button
                      type="button"
                      onClick={() => update('logo_url', null)}
                      className="text-[11px] font-semibold text-red-600 hover:text-red-700 flex items-center gap-1"
                    >
                      <Trash2 size={12} /> Hapus Logo
                    </button>
                  )}
                </label>
                
                <div className="flex items-center gap-4">
                  {config.logo_url ? (
                    <div className="relative h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs flex items-center justify-center">
                      <img
                        src={config.logo_url}
                        alt="Logo Sekolah"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="h-16 w-16 shrink-0 rounded-xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-slate-400">
                      <ImageIcon size={20} />
                      <span className="text-[9px] mt-0.5">Tanpa Logo</span>
                    </div>
                  )}

                  <div className="flex-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:border-slate-300 transition">
                      <UploadCloud size={14} className="text-blue-600" />
                      <span>{config.logo_url ? 'Ganti Logo' : 'Unggah File Logo'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          if (file.size > 2 * 1024 * 1024) {
                            alert('Ukuran file logo maksimal 2MB')
                            return
                          }
                          const reader = new FileReader()
                          reader.onload = (event) => {
                            const result = event.target?.result as string
                            if (result) update('logo_url', result)
                          }
                          reader.readAsDataURL(file)
                        }}
                      />
                    </label>
                    <p className="text-[11px] text-slate-500 mt-1.5 leading-tight">
                      Format PNG (latar belakang transparan disarankan), JPG, atau SVG. Logo akan otomatis dipasang di sisi kiri Kop Surat rapor.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Instansi Induk / Pemerintah Daerah
                </label>
                <Input
                  value={config.institution_header}
                  onChange={(e) => update('institution_header', e.target.value)}
                  placeholder="Contoh: PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA • DINAS PENDIDIKAN"
                  required
                />
                <span className="text-[11px] text-slate-400 mt-0.5 block">
                  Tampil pada baris paling atas kop surat resmi sebelum nama sekolah.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Resmi Sekolah / Lembaga
                </label>
                <Input
                  value={config.school_name}
                  onChange={(e) => update('school_name', e.target.value)}
                  placeholder="Contoh: SMK PRATAMA KREATIF MANDIRI"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Baris Akreditasi & NPSN
                </label>
                <Input
                  value={config.school_subtext}
                  onChange={(e) => update('school_subtext', e.target.value)}
                  placeholder="Contoh: Kurikulum Merdeka • Terakreditasi A • NPSN: 20262027"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Alamat Lengkap & Kontak Resmi
                </label>
                <textarea
                  value={config.school_address}
                  onChange={(e) => update('school_address', e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-blue-500"
                  placeholder="Contoh: Jl. Raya Pendidikan No. 45, Jakarta • Telp: (021) 7890123 • Email: info@pratama.sch.id"
                />
              </div>
            </div>
          )}

          {/* TAB 2: PEJABAT & TITIMANGSA */}
          {activeTab === 'pejabat' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kota Penerbitan Rapor
                  </label>
                  <Input
                    value={config.report_city}
                    onChange={(e) => update('report_city', e.target.value)}
                    placeholder="Contoh: Jakarta"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal Rapor Tertulis
                  </label>
                  <Input
                    value={config.report_date}
                    onChange={(e) => update('report_date', e.target.value)}
                    placeholder="Contoh: 20 Desember 2025 (Kosong = Otomatis hari ini)"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Kosongkan jika ingin tanggal otomatis mengikuti tanggal cetak.
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-3">
                <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Kepala Sekolah (Penandatangan Dokumen)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Lengkap & Gelar
                    </label>
                    <Input
                      value={config.principal_name}
                      onChange={(e) => update('principal_name', e.target.value)}
                      placeholder="Contoh: Dr. H. Ahmad Pratama, M.Pd."
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      NIP / NIK
                    </label>
                    <Input
                      value={config.principal_nip}
                      onChange={(e) => update('principal_nip', e.target.value)}
                      placeholder="Contoh: 19710315 199802 1 002"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-3">
                <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Wakil Kepala Sekolah / Kurikulum
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Lengkap & Gelar
                    </label>
                    <Input
                      value={config.curriculum_director_name}
                      onChange={(e) => update('curriculum_director_name', e.target.value)}
                      placeholder="Contoh: Dra. Hj. Siti Nurhaliza, M.Pd."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      NIP / NIK
                    </label>
                    <Input
                      value={config.curriculum_director_nip}
                      onChange={(e) => update('curriculum_director_nip', e.target.value)}
                      placeholder="Contoh: 19780512 200312 2 004"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TAMPILAN NILAI */}
          {activeTab === 'format' && (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Dokumen Rapor
                </label>
                <Input
                  value={config.report_title}
                  onChange={(e) => update('report_title', e.target.value)}
                  placeholder="Contoh: LAPORAN HASIL EVALUASI BELAJAR SISWA (RAPOR AKADEMIK)"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Kurikulum
                  </label>
                  <Input
                    value={config.curriculum_name}
                    onChange={(e) => update('curriculum_name', e.target.value)}
                    placeholder="Contoh: Kurikulum Merdeka"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Standar KKM Standar Rapor
                  </label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={config.passing_grade_standard}
                    onChange={(e) => update('passing_grade_standard', Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <p className="text-xs font-bold text-slate-700">Elemen Kolom Rapor:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={config.show_kkm}
                      onChange={(e) => update('show_kkm', e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    <span className="font-semibold text-slate-800">Tampilkan Kolom KKM</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={config.show_predicate}
                      onChange={(e) => update('show_predicate', e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    <span className="font-semibold text-slate-800">Tampilkan Kolom Predikat (A/B/C)</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={config.show_competency}
                      onChange={(e) => update('show_competency', e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    <span className="font-semibold text-slate-800">Catatan Capaian Kompetensi</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={config.show_qr_validation}
                      onChange={(e) => update('show_qr_validation', e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    <span className="font-semibold text-slate-800">Tampilkan QR Validasi Dokumen</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Kaki Dokumen Resmi (Watermark / Legal Notice)
                </label>
                <Input
                  value={config.watermark_text}
                  onChange={(e) => update('watermark_text', e.target.value)}
                  placeholder="Contoh: Dokumen ini dicetak secara sah melalui portal akademik appleEdu."
                />
              </div>
            </div>
          )}

          {/* TAB 4: PILIHAN PRESET */}
          {activeTab === 'preset' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                Pilih gaya preset blangko yang sesuai dengan jenjang dan kebutuhan kurikulum sekolah Anda:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  onClick={() => applyPreset('merdeka')}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition ${
                    config.preset === 'merdeka'
                      ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                      Standar
                    </span>
                    {config.preset === 'merdeka' && (
                      <CheckCircle2 size={16} className="text-blue-600" />
                    )}
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">Kurikulum Merdeka</h4>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Format resmi Kemendikbudristek dengan kolom Capaian Pembelajaran & KKM.
                  </p>
                </div>

                <div
                  onClick={() => applyPreset('vokasi')}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition ${
                    config.preset === 'vokasi'
                      ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Kejuruan
                    </span>
                    {config.preset === 'vokasi' && (
                      <CheckCircle2 size={16} className="text-blue-600" />
                    )}
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">SMK & Vokasi</h4>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Format khusus sekolah kejuruan dengan penekanan kompetensi praktik keahlian.
                  </p>
                </div>

                <div
                  onClick={() => applyPreset('ringkas')}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition ${
                    config.preset === 'ringkas'
                      ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      1 Lembar
                    </span>
                    {config.preset === 'ringkas' && (
                      <CheckCircle2 size={16} className="text-blue-600" />
                    )}
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">Ringkas (PTS / Sisipan)</h4>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Format kompak dan hemat kertas, ideal untuk rapor tengah semester.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Mini Live Preview Box */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-800 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Pratinjau Kop Surat Live:
            </p>
            <div className="bg-white p-3 rounded-lg border border-slate-200 text-center font-sans">
              <p className="text-[9px] font-semibold text-slate-600 tracking-wider uppercase">
                {config.institution_header || 'INSTANSI INDUK'}
              </p>
              <h5 className="text-xs font-bold text-slate-950 uppercase mt-0.5">
                {config.school_name || 'NAMA SEKOLAH'}
              </h5>
              <p className="text-[9px] text-slate-500 mt-0.5">
                {config.school_subtext || 'Subteks Akreditasi / NPSN'}
              </p>
              <p className="text-[8px] text-slate-400 mt-0.5">
                {config.school_address || 'Alamat Sekolah'}
              </p>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={saving}>
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              {saving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  <span>Simpan & Terapkan Blangko</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
