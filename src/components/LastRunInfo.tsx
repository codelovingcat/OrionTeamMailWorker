// Son çalışma zamanı ve günlük istatistik bilgisi

import AutomaticDeliveryControl from './AutomaticDeliveryControl'
import { DashboardStats } from '../lib/types'
import { Clock } from 'lucide-react'

interface LastRunInfoProps {
  stats: DashboardStats | null
  loading: boolean
  onChange?:()=>void
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return 'Henüz deneme yok'
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'Az önce'
  if (mins < 60) return `${mins} dk önce`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} sa önce`
  return `${Math.floor(hours / 24)} gün önce`
}

export default function LastRunInfo({ stats, loading, onChange }: LastRunInfoProps) {
  return (
          <div className="bg-gray-800 border border-gray-700 rounded-2xl px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {!stats?<span className="text-xs text-gray-400">Gönderim istatistikleri {loading?'yükleniyor…':'alınamadı'}</span>:<>

        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <div className="w-7 h-7 bg-purple-500/20 text-purple-400 rounded-lg flex items-center justify-center">
            <Clock className="w-3.5 h-3.5" />
          </div>
          <span className="text-gray-400">Son gönderim denemesi</span>
          <span className="text-white font-medium">
            {timeAgo(stats.last_run_at)}
          </span>
          {stats.last_run_at && (
            <span className="text-gray-600 text-xs">
              ({new Date(stats.last_run_at).toLocaleString('tr-TR', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
              })})
            </span>
          )}
        </div>
        </>}
        <div className="w-px h-4 bg-gray-700 hidden sm:block" />
        <AutomaticDeliveryControl onChange={onChange} />
      </div>
    </div>
  )
}
