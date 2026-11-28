import { useRef, useState } from 'react'
import { Camera, Image as ImageIcon, Trash2, Upload, AlertCircle, Check } from 'lucide-react'
import { Button } from '@/components/ui'

const MAX_BYTES = 200 * 1024 // 200 KB

interface PhotoUploadInputProps {
  value?: string | null
  onChange: (val: string | null) => void
  label?: string
  helperText?: string
  disabled?: boolean
  className?: string
}

export function PhotoUploadInput({
  value,
  onChange,
  label = 'Foto Profil',
  helperText = 'Format JPG/PNG/WebP, rasio 1:1 (persegi), maks 200 KB.',
  disabled = false,
  className = '',
}: PhotoUploadInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>('')
  const [successInfo, setSuccessInfo] = useState<string>('')

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setError('')
    setSuccessInfo('')

    // Reset input so same file can be selected again if needed
    e.target.value = ''

    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar (JPG, JPEG, PNG, atau WebP).')
      return
    }

    const reader = new FileReader()
    reader.onerror = () => {
      setError('Gagal membaca file gambar.')
    }

    reader.onload = () => {
      const img = new Image()
      img.onerror = () => {
        setError('Format gambar tidak valid atau rusak.')
      }

      img.onload = () => {
        try {
          // Crop centered to 1:1 square
          const minDim = Math.min(img.width, img.height)
          const sx = (img.width - minDim) / 2
          const sy = (img.height - minDim) / 2

          // Target output canvas dimension (max 400x400 for crisp 1:1 display well under 200KB)
          const targetDim = Math.min(400, Math.max(minDim, 150))
          const canvas = document.createElement('canvas')
          canvas.width = targetDim
          canvas.height = targetDim

          const ctx = canvas.getContext('2d')
          if (!ctx) {
            setError('Gagal memproses gambar pada peramban.')
            return
          }

          // Draw square cropped image
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, targetDim, targetDim)

          // Export as JPEG with optimal quality
          let quality = 0.88
          let dataUrl = canvas.toDataURL('image/jpeg', quality)

          // Measure base64 byte length
          let base64Part = dataUrl.split(',')[1] || ''
          let approxBytes = Math.round((base64Part.length * 3) / 4)

          // If still over 200KB, reduce quality progressively
          while (approxBytes > MAX_BYTES && quality > 0.3) {
            quality -= 0.15
            dataUrl = canvas.toDataURL('image/jpeg', quality)
            base64Part = dataUrl.split(',')[1] || ''
            approxBytes = Math.round((base64Part.length * 3) / 4)
          }

          if (approxBytes > MAX_BYTES) {
            setError(`Ukuran foto melebihi batas 200 KB (${Math.round(approxBytes / 1024)} KB). Harap gunakan foto dengan dimensi lebih kecil.`)
            return
          }

          onChange(dataUrl)
          setSuccessInfo(`Foto 1:1 siap (${Math.round(approxBytes / 1024)} KB)`)
        } catch {
          setError('Terjadi kendala saat memproses gambar.')
        }
      }

      img.src = reader.result as string
    }

    reader.readAsDataURL(file)
  }

  function handleRemove() {
    onChange(null)
    setError('')
    setSuccessInfo('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <span className="block text-xs font-semibold text-slate-700">
          {label}
        </span>
      )}

      <div className="flex items-center gap-3.5">
        {/* 1:1 Square Preview Container */}
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-50 shadow-2xs group">
          {value ? (
            <img
              src={value}
              alt="Foto Profil"
              className="h-full w-full object-cover aspect-square"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
              <Camera size={22} className="stroke-[1.5]" />
              <span className="text-[9px] font-semibold mt-0.5 text-slate-400">1:1</span>
            </div>
          )}

          {/* Overlay hover trigger */}
          {!disabled && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center bg-slate-950/40 opacity-0 transition-opacity group-hover:opacity-100"
              title="Pilih foto"
            >
              <Camera size={18} className="text-white" />
            </button>
          )}
        </div>

        {/* Action Controls */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-slate-700 hover:text-slate-900 shadow-2xs"
            >
              <Upload size={13} />
              <span>{value ? 'Ganti Foto' : 'Pilih Foto (1:1)'}</span>
            </Button>

            {value && !disabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                className="h-8 gap-1 px-2 text-xs font-semibold text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 size={13} />
                <span>Hapus</span>
              </Button>
            )}
          </div>

          <p className="text-[11px] leading-tight text-slate-400">
            {helperText}
          </p>

          {successInfo && (
            <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 animate-in fade-in">
              <Check size={12} strokeWidth={3} />
              {successInfo}
            </p>
          )}

          {error && (
            <p className="flex items-center gap-1 text-[11px] font-medium text-red-600 animate-in fade-in">
              <AlertCircle size={12} />
              {error}
            </p>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/jpg"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />
    </div>
  )
}
