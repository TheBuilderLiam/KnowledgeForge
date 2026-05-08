import { Link } from 'react-router-dom'
import { formatBytes, formatDate, statusColor, cn } from '@/lib/utils'
import QualityScoreBadge from './QualityScoreBadge'
import { RefreshCw, Trash2, Download, Eye } from 'lucide-react'

export interface DocRow {
  id: number
  uuid: string
  original_filename: string
  file_extension: string
  file_size: number
  title: string
  department: string
  status: string
  chunk_count: number
  quality_score: number
  processing_time_seconds: number
  created_at: string
}

interface Props {
  docs: DocRow[]
  onReprocess?: (uuid: string) => void
  onDelete?: (uuid: string) => void
  onDownload?: (uuid: string) => void
}

export default function DocumentTable({ docs, onReprocess, onDelete, onDownload }: Props) {
  if (!docs.length) {
    return (
      <div className="text-center py-16 text-slate-400">
        <p className="text-lg font-medium">No documents yet</p>
        <p className="text-sm mt-1">Upload your first SOP to get started</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200">
            {['Document', 'Department', 'Status', 'Chunks', 'Quality', 'Uploaded', ''].map((h) => (
              <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {docs.map((doc) => (
            <tr key={doc.uuid} className="hover:bg-slate-50 transition-colors group">
              <td className="px-4 py-3">
                <Link to={`/documents/${doc.uuid}`} className="hover:underline">
                  <p className="font-medium text-slate-800 truncate max-w-xs">
                    {doc.title || doc.original_filename}
                  </p>
                  <p className="text-xs text-slate-400 font-mono uppercase mt-0.5">
                    {doc.file_extension.replace('.', '')} · {formatBytes(doc.file_size)}
                  </p>
                </Link>
              </td>
              <td className="px-4 py-3 text-slate-600">{doc.department || '—'}</td>
              <td className="px-4 py-3">
                <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium capitalize', statusColor(doc.status))}>
                  {doc.status}
                </span>
              </td>
              <td className="px-4 py-3 text-slate-600 font-mono">{doc.chunk_count || '—'}</td>
              <td className="px-4 py-3">
                <QualityScoreBadge score={doc.quality_score} size="sm" />
              </td>
              <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(doc.created_at)}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Link
                    to={`/documents/${doc.uuid}`}
                    className="p-1.5 text-slate-400 hover:text-blue-500 rounded-lg hover:bg-blue-50"
                    title="View"
                  >
                    <Eye className="w-4 h-4" />
                  </Link>
                  {onDownload && (
                    <button
                      onClick={() => onDownload(doc.uuid)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                      title="Download original"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                  {onReprocess && (
                    <button
                      onClick={() => onReprocess(doc.uuid)}
                      className="p-1.5 text-slate-400 hover:text-brand-500 rounded-lg hover:bg-brand-50"
                      title="Re-process"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={() => onDelete(doc.uuid)}
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
