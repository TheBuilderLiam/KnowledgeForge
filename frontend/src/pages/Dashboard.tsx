import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Layers, BarChart3, Clock, Upload, Search, TrendingUp } from 'lucide-react'
import api from '@/lib/api'
import { cn, formatDate, statusColor } from '@/lib/utils'

interface Analytics {
  total_documents: number
  by_status: Record<string, number>
  by_department: { department: string; count: number }[]
  avg_quality_score: number
  avg_processing_time_seconds: number
  total_chunks: number
  recent_documents: { uuid: string; title: string; status: string; created_at: string }[]
}

export default function Dashboard() {
  const [data, setData] = useState<Analytics | null>(null)

  useEffect(() => {
    api.get('/analytics').then((r) => setData(r.data)).catch(() => {})
  }, [])

  if (!data) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-48 bg-slate-200 rounded-lg" />
          <div className="grid grid-cols-4 gap-6">
            {[1,2,3,4].map(i => <div key={i} className="h-28 bg-slate-200 rounded-2xl" />)}
          </div>
        </div>
      </div>
    )
  }

  const stats = [
    { label: 'Total Documents', value: data.total_documents, icon: FileText, color: 'text-blue-600 bg-blue-100' },
    { label: 'Total Chunks', value: data.total_chunks, icon: Layers, color: 'text-emerald-600 bg-emerald-100' },
    { label: 'Avg Quality', value: `${data.avg_quality_score}/5`, icon: TrendingUp, color: 'text-purple-600 bg-purple-100' },
    { label: 'Avg Processing', value: `${data.avg_processing_time_seconds}s`, icon: Clock, color: 'text-amber-600 bg-amber-100' },
  ]

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-heading font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">SOP Knowledge Management overview</p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-colors"
          >
            <Upload className="w-4 h-4" /> Upload
          </Link>
          <Link
            to="/search"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
          >
            <Search className="w-4 h-4" /> Search
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{s.label}</span>
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', s.color)}>
                <s.icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-heading font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">By Status</h3>
          <div className="space-y-3">
            {Object.entries(data.by_status).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between">
                <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium capitalize', statusColor(status))}>
                  {status}
                </span>
                <span className="text-sm font-mono text-slate-700">{count}</span>
              </div>
            ))}
            {Object.keys(data.by_status).length === 0 && (
              <p className="text-sm text-slate-400">No documents yet</p>
            )}
          </div>
        </div>

        {/* Departments */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">By Department</h3>
          <div className="space-y-3">
            {data.by_department.map((d) => (
              <div key={d.department} className="flex items-center justify-between">
                <span className="text-sm text-slate-600 truncate">{d.department}</span>
                <span className="text-sm font-mono text-slate-700">{d.count}</span>
              </div>
            ))}
            {data.by_department.length === 0 && (
              <p className="text-sm text-slate-400">No departments yet</p>
            )}
          </div>
        </div>

        {/* Recent */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Recent Documents</h3>
          <div className="space-y-3">
            {data.recent_documents.map((d) => (
              <Link
                key={d.uuid}
                to={`/documents/${d.uuid}`}
                className="flex items-center gap-3 hover:bg-slate-50 rounded-lg p-2 -mx-2 transition-colors"
              >
                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-700 truncate">{d.title}</p>
                  <p className="text-xs text-slate-400">{d.created_at ? formatDate(d.created_at) : ''}</p>
                </div>
                <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-medium capitalize shrink-0', statusColor(d.status))}>
                  {d.status}
                </span>
              </Link>
            ))}
            {data.recent_documents.length === 0 && (
              <p className="text-sm text-slate-400">Upload your first document</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
