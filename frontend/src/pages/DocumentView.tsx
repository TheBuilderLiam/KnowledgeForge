import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, Download, RefreshCw, Trash2 } from 'lucide-react'
import QualityScoreBadge from '@/components/QualityScoreBadge'
import { cn, formatBytes, formatDate, statusColor } from '@/lib/utils'
import api from '@/lib/api'

export default function DocumentView() {
  const { uuid } = useParams<{ uuid: string }>()
  const navigate = useNavigate()
  const [doc, setDoc] = useState<any>(null)
  const [rawContent, setRawContent] = useState('')
  const [restructuredContent, setRestructuredContent] = useState('')
  const [activeTab, setActiveTab] = useState<'side-by-side' | 'restructured' | 'quality'>('side-by-side')
  const [qualityDetails, setQualityDetails] = useState<any>(null)

  useEffect(() => {
    if (!uuid) return
    api.get(`/documents/${uuid}`).then((r) => {
      setDoc(r.data)
      if (r.data.quality_details) {
        try { setQualityDetails(JSON.parse(r.data.quality_details)) } catch {}
      }
    })
    api.get(`/documents/${uuid}/content`, { params: { version: 'raw' } })
      .then((r) => setRawContent(r.data.content))
      .catch(() => {})
    api.get(`/documents/${uuid}/content`, { params: { version: 'restructured' } })
      .then((r) => setRestructuredContent(r.data.content))
      .catch(() => {})
  }, [uuid])

  if (!doc) {
    return <div className="p-8"><div className="animate-pulse h-8 w-48 bg-slate-200 rounded-lg" /></div>
  }

  const handleDelete = async () => {
    if (!confirm('Delete this document permanently?')) return
    await api.delete(`/documents/${uuid}`)
    navigate('/documents')
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-3">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-2xl font-heading font-bold text-slate-900">
            {doc.title || doc.original_filename}
          </h1>
          <div className="flex items-center gap-4 mt-2 text-sm text-slate-500">
            <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium capitalize', statusColor(doc.status))}>
              {doc.status}
            </span>
            {doc.department && <span>{doc.department}</span>}
            <span className="font-mono text-xs">{doc.file_extension.replace('.', '').toUpperCase()} · {formatBytes(doc.file_size)}</span>
            <span>{formatDate(doc.created_at)}</span>
            {doc.quality_score > 0 && <QualityScoreBadge score={doc.quality_score} size="sm" />}
          </div>
          {doc.summary && <p className="text-sm text-slate-600 mt-3 max-w-2xl">{doc.summary}</p>}
          {doc.tags && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {doc.tags.split(',').map((t: string) => t.trim()).filter(Boolean).map((tag: string) => (
                <span key={tag} className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs text-slate-600">{tag}</span>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <a
            href={`/api/v1/documents/${uuid}/download`}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm text-slate-700"
          >
            <Download className="w-4 h-4" /> Original
          </a>
          <button
            onClick={() => api.post(`/documents/${uuid}/reprocess`)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm text-slate-700"
          >
            <RefreshCw className="w-4 h-4" /> Re-process
          </button>
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-sm text-red-600"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      </div>

      {/* Meta row */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Document ID', value: doc.document_id_field || '—' },
          { label: 'Version', value: doc.version || '—' },
          { label: 'Chunks', value: doc.chunk_count },
          { label: 'Processing Time', value: `${doc.processing_time_seconds}s` },
        ].map((m) => (
          <div key={m.label} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500 mb-1">{m.label}</p>
            <p className="text-sm font-semibold text-slate-800 font-mono">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 bg-slate-100 rounded-xl p-1 w-fit">
        {[
          { key: 'side-by-side', label: 'Side by Side' },
          { key: 'restructured', label: 'Restructured' },
          { key: 'quality', label: 'Quality Review' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              activeTab === tab.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'side-by-side' && (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Original Extracted Text</p>
            </div>
            <div className="p-5 max-h-[70vh] overflow-y-auto scrollbar-thin">
              <pre className="text-sm text-slate-700 whitespace-pre-wrap font-mono leading-relaxed">{rawContent || 'Not available'}</pre>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-100">
              <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">AI Restructured</p>
            </div>
            <div className="p-5 max-h-[70vh] overflow-y-auto scrollbar-thin prose prose-sm prose-slate max-w-none">
              <ReactMarkdown>{restructuredContent || 'Not available'}</ReactMarkdown>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'restructured' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-h-[75vh] overflow-y-auto scrollbar-thin prose prose-sm prose-slate max-w-none">
          <ReactMarkdown>{restructuredContent || 'Not available'}</ReactMarkdown>
        </div>
      )}

      {activeTab === 'quality' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          {qualityDetails ? (
            <div className="space-y-6">
              <div className="grid grid-cols-4 gap-4">
                {['completeness', 'accuracy', 'clarity', 'rag_readiness'].map((key) => (
                  <div key={key} className="text-center p-4 bg-slate-50 rounded-xl">
                    <p className="text-xs text-slate-500 mb-2 capitalize">{key.replace('_', ' ')}</p>
                    <p className="text-3xl font-heading font-bold text-slate-800">{qualityDetails[key] || '—'}</p>
                    <p className="text-xs text-slate-400">/ 5</p>
                  </div>
                ))}
              </div>
              {qualityDetails.issues_found?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">Issues Found</p>
                  <ul className="list-disc list-inside text-sm text-slate-600 space-y-1">
                    {qualityDetails.issues_found.map((issue: string, i: number) => <li key={i}>{issue}</li>)}
                  </ul>
                </div>
              )}
              {qualityDetails.corrections_made?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">Corrections Made</p>
                  <ul className="list-disc list-inside text-sm text-slate-600 space-y-1">
                    {qualityDetails.corrections_made.map((c: string, i: number) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
              {qualityDetails.to_be_completed_confirmed?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">[TO BE COMPLETED] Sections Verified</p>
                  <ul className="list-disc list-inside text-sm text-amber-600 space-y-1">
                    {qualityDetails.to_be_completed_confirmed.map((s: string, i: number) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No quality review data available</p>
          )}
        </div>
      )}

      {doc.error_message && (
        <div className="mt-6 px-5 py-4 bg-red-50 border border-red-200 rounded-xl">
          <p className="text-sm font-semibold text-red-700 mb-1">Error</p>
          <p className="text-sm text-red-600 font-mono">{doc.error_message}</p>
        </div>
      )}
    </div>
  )
}
