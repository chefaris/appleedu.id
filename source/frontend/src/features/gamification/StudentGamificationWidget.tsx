import { useState } from 'react'
import {
  Award,
  ChevronRight,
  Flame,
  Medal,
  RefreshCw,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react'
import { Badge, Button, Card, Progress } from '@/components/ui'
import {
  gamificationApi,
  type GamificationOverview,
  type LeaderboardResponse,
} from './api'

interface Props {
  data: GamificationOverview | null
  loading: boolean
  onRefresh?: () => void
}

export function StudentGamificationWidget({ data, loading, onRefresh }: Props) {
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [showBadgesModal, setShowBadgesModal] = useState(false)
  const [showLogsModal, setShowLogsModal] = useState(false)

  const [leaderboardData, setLeaderboardData] = useState<LeaderboardResponse | null>(null)
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false)

  const handleOpenLeaderboard = async () => {
    setShowLeaderboard(true)
    setLoadingLeaderboard(true)
    try {
      const res = await gamificationApi.getLeaderboard()
      setLeaderboardData(res)
    } catch (err) {
      console.error('Failed to load leaderboard:', err)
    } finally {
      setLoadingLeaderboard(false)
    }
  }

  if (loading) {
    return (
      <Card className="h-44 animate-pulse bg-slate-100 p-6" />
    )
  }

  if (!data) return null

  const progress = data.level_progress

  return (
    <>
      <Card className="relative overflow-hidden border-amber-200/60 bg-gradient-to-br from-amber-500/[.07] via-white to-blue-500/[.04] p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Level & XP Info */}
          <div className="flex items-center gap-4">
            <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 text-2xl shadow-md shadow-amber-500/20">
              <span>{data.level_icon || '⚡'}</span>
              <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                Lvl {data.level}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  {data.level_title}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  <Sparkles size={11} className="text-amber-600" />
                  {data.xp_points.toLocaleString()} XP
                </span>
              </div>
              <h3 className="mt-0.5 text-base font-bold text-slate-900">
                Pencapaian Belajar Siswa
              </h3>
              <p className="text-xs text-slate-500">
                {progress.next_level_xp
                  ? `${(progress.next_level_xp - data.xp_points).toLocaleString()} XP lagi menuju Level ${data.level + 1}`
                  : 'Tingkat Level Maksimal Tercapai!'}
              </p>
            </div>
          </div>

          {/* Quick Metrics & Actions */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50/80 px-3 py-2 text-xs font-semibold text-orange-800">
              <Flame size={15} className="text-orange-500" />
              <span>{data.streak_days} Hari Streak</span>
            </div>

            {data.student.rank_in_class && (
              <div className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs font-semibold text-blue-800">
                <Trophy size={15} className="text-blue-600" />
                <span>Peringkat #{data.student.rank_in_class} Rombel</span>
              </div>
            )}

            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenLeaderboard}
              className="gap-1.5 border-slate-200 bg-white shadow-sm hover:bg-slate-50"
            >
              <Medal size={15} className="text-amber-600" />
              Papan Peringkat
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowBadgesModal(true)}
              className="gap-1.5 border-slate-200 bg-white shadow-sm hover:bg-slate-50"
            >
              <Award size={15} className="text-purple-600" />
              Lencana ({data.unlocked_badges_count}/{data.total_badges_count})
            </Button>
          </div>
        </div>

        {/* Progress bar to next level */}
        <div className="mt-4 pt-3 border-t border-slate-200/60">
          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
            <span>Progress Level {data.level}</span>
            <span className="font-semibold text-slate-700">{progress.progress_percent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-400 transition-all duration-500"
              style={{ width: `${progress.progress_percent}%` }}
            />
          </div>
        </div>
      </Card>

      {/* Leaderboard Modal */}
      {showLeaderboard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500 text-white shadow-sm">
                  <Trophy size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Papan Peringkat Belajar</h3>
                  <p className="text-xs text-slate-500">
                    {leaderboardData?.class_group?.name ? `Rombel: ${leaderboardData.class_group.name}` : 'Peringkat Seluruh Rombel'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowLeaderboard(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {loadingLeaderboard ? (
                <div className="space-y-3 py-6 text-center">
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-amber-500" />
                  <p className="text-xs text-slate-500">Memuat papan peringkat...</p>
                </div>
              ) : leaderboardData?.leaderboard.length ? (
                <div className="space-y-2.5">
                  {leaderboardData.leaderboard.map((item) => {
                    const isTop1 = item.rank === 1
                    const isTop2 = item.rank === 2
                    const isTop3 = item.rank === 3

                    return (
                      <div
                        key={item.student_id}
                        className={`flex items-center justify-between rounded-xl p-3.5 transition-all ${
                          item.is_current_user
                            ? 'border-2 border-amber-400 bg-amber-50/70 shadow-sm'
                            : isTop1
                            ? 'border border-amber-200 bg-gradient-to-r from-amber-50 to-white'
                            : isTop2
                            ? 'border border-slate-200 bg-gradient-to-r from-slate-50 to-white'
                            : isTop3
                            ? 'border border-orange-200 bg-gradient-to-r from-orange-50/40 to-white'
                            : 'border border-slate-100 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl font-bold text-xs ${
                              isTop1
                                ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                                : isTop2
                                ? 'bg-slate-400 text-white'
                                : isTop3
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isTop1 ? '🥇' : isTop2 ? '🥈' : isTop3 ? '🥉' : item.rank}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {item.name}
                              </p>
                              {item.is_current_user && (
                                <span className="rounded bg-amber-200/80 px-1.5 py-0.2 text-[10px] font-bold text-amber-900">
                                  Kamu
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">
                              {item.level_icon} {item.level_title} • {item.badges_count} Lencana
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-3">
                          <p className="text-sm font-bold text-slate-900">
                            {item.xp_points.toLocaleString()} <span className="text-xs text-amber-600">XP</span>
                          </p>
                          <span className="text-[11px] text-slate-400">Level {item.level}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-slate-500">
                  Belum ada catatan XP untuk rombel ini.
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 bg-slate-50 px-6 py-3.5 text-right">
              <Button variant="secondary" size="sm" onClick={() => setShowLeaderboard(false)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Badges Modal */}
      {showBadgesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-purple-600 text-white shadow-sm">
                  <Award size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Koleksi Lencana Prestasi</h3>
                  <p className="text-xs text-slate-500">
                    {data.unlocked_badges_count} dari {data.total_badges_count} lencana telah terbuka
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBadgesModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                {data.badges.map((badge) => (
                  <div
                    key={badge.key}
                    className={`rounded-xl border p-4 transition-all ${
                      badge.unlocked
                        ? 'border-purple-200 bg-purple-50/40 shadow-sm'
                        : 'border-slate-200 bg-slate-50/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl shadow-sm ${
                          badge.unlocked
                            ? 'bg-gradient-to-tr from-purple-600 to-indigo-500 text-white'
                            : 'bg-slate-200 text-slate-400 grayscale'
                        }`}
                      >
                        {badge.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-slate-900 text-sm">
                            {badge.title}
                          </h4>
                          {badge.unlocked ? (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-800">
                              Terbuka
                            </span>
                          ) : (
                            <span className="rounded bg-slate-200 px-1.5 py-0.2 text-[10px] font-bold text-slate-600">
                              Terkunci
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500 leading-snug">
                          {badge.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 bg-slate-50 px-6 py-3.5 text-right">
              <Button variant="secondary" size="sm" onClick={() => setShowBadgesModal(false)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
