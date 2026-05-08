import { useState } from 'react'
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

interface Source {
  chunk_id: string
  score: number
  section_title: string
  document_title: string
  document_uuid: string
  content_preview: string
}

export default function SourceCitation({ sources }: { sources: Source[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
        Sources ({sources.length})
      </p>
      {sources.map((s, i) => (
        <div key={s.chunk_id} className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            onClick={() => toggle(s.chunk_id)}
            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
          >
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center shrink-0">
              {i + 1}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-800 truncate">{s.document_title}</p>
              <p className="text-xs text-slate-500 truncate">{s.section_title}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={cn(
                'text-xs font-mono px-2 py-0.5 rounded-full',
                s.score > 0.8 ? 'bg-emerald-100 text-emerald-700' :
                s.score > 0.6 ? 'bg-blue-100 text-blue-700' :
                'bg-slate-100 text-slate-500'
              )}>
                {(s.score * 100).toFixed(0)}%
              </span>
              {expanded.has(s.chunk_id) ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
            </div>
          </button>
          {expanded.has(s.chunk_id) && (
            <div className="px-4 pb-4 border-t border-slate-100">
              <p className="text-sm text-slate-600 font-mono mt-3 leading-relaxed whitespace-pre-wrap">
                {s.content_preview}
                {s.content_preview.length >= 300 && '…'}
              </p>
              <Link
                to={`/documents/${s.document_uuid}`}
                className="inline-flex items-center gap-1 mt-3 text-xs text-blue-500 hover:underline"
              >
                View full document <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
