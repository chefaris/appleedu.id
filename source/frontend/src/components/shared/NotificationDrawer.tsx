import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { BellRing, CheckCheck, CircleHelp, ClipboardList, GraduationCap, Megaphone, MessageSquareText, ScanLine, UserRoundPlus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui'
import { ApiError, apiRequest } from '@/lib/api/client'
import { formatDateTime24 } from '@/lib/time'

type Notification = {
  id: number
  type: string
  title: string
  body?: string | null
  action_url?: string | null
  read_at?: string | null
  created_at: string
}

type NotificationResponse = {
  data: Notification[]
  meta: { unread_count: number }
}

const icons = {
  announcement: Megaphone,
  assignment: ClipboardList,
  quiz: CircleHelp,
  discussion: MessageSquareText,
  attendance: ScanLine,
  enrollment: GraduationCap,
  user_created: UserRoundPlus,
} as const

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.status === 401
      ? 'Sesi login tidak terbaca. Muat ulang halaman dan login kembali.'
      : error.message
  }

  return error instanceof Error ? error.message : 'Notifikasi gagal dimuat.'
}

export function NotificationDrawer({
  open,
  onClose,
  onUnreadCountChange,
}: {
  open: boolean
  onClose: () => void
  onUnreadCountChange: Dispatch<SetStateAction<number>>
}) {
  const [items, setItems] = useState<Notification[]>([])
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const load = useCallback(async (unreadOnly: boolean) => {
    setLoading(true)
    setError('')

    try {
      const response = await apiRequest<NotificationResponse>(
        `/notifications${unreadOnly ? '?unread=1' : ''}`,
      )
      setItems(response.data)
      onUnreadCountChange(response.meta.unread_count)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoading(false)
    }
  }, [onUnreadCountChange])

  useEffect(() => {
    void load(open ? onlyUnread : true)
  }, [open, onlyUnread, load])

  async function openItem(notification: Notification) {
    setError('')
    try {
      if (!notification.read_at) {
        await apiRequest(`/notifications/${notification.id}/read`, {
          method: 'POST',
          body: JSON.stringify({}),
        })
        setItems(current => current.map(item => item.id === notification.id
          ? { ...item, read_at: new Date().toISOString() }
          : item))
        onUnreadCountChange(count => Math.max(0, count - 1))
      }

      onClose()
      if (notification.action_url) navigate(notification.action_url)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function readAll() {
    setError('')
    try {
      await apiRequest('/notifications/read-all', {
        method: 'POST',
        body: JSON.stringify({}),
      })
      onUnreadCountChange(0)
      await load(onlyUnread)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  return <AnimatePresence>{open && <>
    <motion.button
      aria-label="Tutup notifikasi"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] cursor-default bg-slate-950/30 backdrop-blur-[2px]"
    />
    <motion.aside
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ duration: .22, ease: 'easeOut' }}
      className="fixed inset-y-0 right-0 z-[80] w-[min(420px,94vw)] bg-white shadow-[-24px_0_60px_rgba(15,23,42,.14)]"
      aria-label="Pusat notifikasi"
    >
      <div className="flex h-[72px] items-center justify-between border-b border-slate-100 px-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Activity center</p>
          <h3 className="mt-1 text-base font-semibold">
            Notifikasi
          </h3>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup notifikasi">
          <X size={18} />
        </Button>
      </div>
      <div className="flex items-center gap-4 border-b border-slate-100 px-5 py-3 text-xs font-semibold">
        <button onClick={() => setOnlyUnread(false)} className={!onlyUnread ? 'text-blue-700' : 'text-slate-400'}>
          Semua
        </button>
        <button onClick={() => setOnlyUnread(true)} className={onlyUnread ? 'text-blue-700' : 'text-slate-400'}>
          Belum dibaca
        </button>
        <button
          onClick={() => void readAll()}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1 text-slate-400 hover:text-slate-700 disabled:opacity-50"
        >
          <CheckCheck size={14} /> Tandai semua
        </button>
      </div>
      <div className="h-[calc(100vh-126px)] overflow-y-auto px-4 py-2">
        {error && <div role="alert" className="m-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <p>{error}</p>
          <button onClick={() => void load(onlyUnread)} className="mt-2 font-semibold underline">
            Coba lagi
          </button>
        </div>}
        {loading && <div className="p-8 text-center text-sm text-slate-400">Memuat...</div>}
        {!loading && !error && !items.length && <div className="p-10 text-center">
          <BellRing size={32} className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm text-slate-500">Tidak ada notifikasi.</p>
        </div>}
        {items.map(notification => {
          const Icon = icons[notification.type as keyof typeof icons] ?? BellRing

          return <button
            key={notification.id}
            onClick={() => void openItem(notification)}
            className={`grid w-full grid-cols-[40px_1fr] gap-3 border-b border-slate-100 px-1 py-4 text-left transition hover:bg-slate-50 ${!notification.read_at ? 'bg-blue-50/30' : ''}`}
          >
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <Icon size={18} />
            </div>
            <div>
              <div className="flex items-start justify-between gap-3">
                <b className="text-sm font-semibold text-slate-800">{notification.title}</b>
                {!notification.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />}
              </div>
              {notification.body && <p className="mt-1 text-xs leading-5 text-slate-500">{notification.body}</p>}
              <small className="mt-2 block text-[10px] text-slate-400">
                {formatDateTime24(notification.created_at)}
              </small>
            </div>
          </button>
        })}
      </div>
    </motion.aside>
  </>}</AnimatePresence>
}
