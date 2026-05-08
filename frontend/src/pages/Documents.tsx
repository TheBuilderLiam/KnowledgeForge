import { useState, useEffect, useCallback } from 'react'
import DocumentTable from '@/components/DocumentTable'
import api from '@/lib/api'

export default function DocumentsPage() {
  const [docs, setDocs] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const limit = 25

  const load = useCallback(() => {
    setLoading(true)
    api.get('/documents', { params: { skip: page * limit, limit } })
      .then((r) => { setDocs(r.data.items); setTotal(r.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [page])

  useEffect(load, [load])

  const handleReprocess = async (uuid: string) => {
    await api.post(`/documents/${uuid}/reprocess`)
    load()
  }

  const handleDelete = async (uuid: string) => {
    if (!confirm('Delete this document permanently?')) return
    await api.delete(`/documents/${uuid}`)
    load()
  }

  const handleDownload = (uuid: string) => {
    const token = localStorage.getItem('access_token')
    window.open(`/api/v1/documents/${uuid}/download?token=${token}`, '_blank')
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-heading font-bold text-slate-900">Documents</h1>
        <p className="text-sm text-slate-500 mt-1">{total} documents processed</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">Loading…</div>
        ) : (
          <DocumentTable
            docs={docs}
            onReprocess={handleReprocess}
            onDelete={handleDelete}
            onDownload={handleDownload}
          />
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="px-4 py-2 rounded-lg text-sm border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">
            Page {page + 1} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
            className="px-4 py-2 rounded-lg text-sm border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}
