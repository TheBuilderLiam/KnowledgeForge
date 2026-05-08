import { useState } from 'react'
import { Loader2, CheckCircle } from 'lucide-react'
import FileDropzone from '@/components/FileDropzone'
import ProcessingStatus from '@/components/ProcessingStatus'
import api from '@/lib/api'

export default function UploadPage() {
  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [queuedUuids, setQueuedUuids] = useState<string[]>([])
  const [error, setError] = useState('')
  const [completedCount, setCompletedCount] = useState(0)

  const upload = async () => {
    if (!files.length) return
    setError('')
    setUploading(true)
    try {
      const form = new FormData()
      files.forEach((f) => form.append('files', f))
      const { data } = await api.post('/documents/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setQueuedUuids(data.queued)
      setFiles([])
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const allDone = queuedUuids.length > 0 && completedCount >= queuedUuids.length

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-heading font-bold text-slate-900">Upload Documents</h1>
        <p className="text-sm text-slate-500 mt-1">
          Upload SOPs for AI-powered restructuring (max 5 files per batch)
        </p>
      </div>

      {queuedUuids.length === 0 ? (
        <div className="space-y-6">
          <FileDropzone files={files} onChange={setFiles} maxFiles={5} />

          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
              {error}
            </div>
          )}

          <button
            onClick={upload}
            disabled={!files.length || uploading}
            className="w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {uploading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Uploading…</>
            ) : (
              `Process ${files.length} file${files.length !== 1 ? 's' : ''}`
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {allDone && (
            <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
              <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
              <p className="text-sm text-emerald-700 font-medium">
                All {queuedUuids.length} documents processed!
              </p>
            </div>
          )}

          {queuedUuids.map((uuid, i) => (
            <div key={uuid} className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-semibold text-slate-700 mb-3">
                Document {i + 1} of {queuedUuids.length}
                <span className="font-mono text-xs text-slate-400 ml-2">{uuid.slice(0, 8)}</span>
              </p>
              <ProcessingStatus
                documentUuid={uuid}
                onComplete={() => setCompletedCount((c) => c + 1)}
              />
            </div>
          ))}

          <button
            onClick={() => { setQueuedUuids([]); setCompletedCount(0) }}
            className="w-full py-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
          >
            Upload More
          </button>
        </div>
      )}
    </div>
  )
}
