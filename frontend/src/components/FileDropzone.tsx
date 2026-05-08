import { useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, X, FileText, FileSpreadsheet, File } from 'lucide-react'
import { cn, formatBytes } from '@/lib/utils'

const ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-excel': ['.xls'],
  'text/csv': ['.csv'],
}

function FileIcon({ ext }: { ext: string }) {
  if (['.xlsx', '.xls', '.csv'].includes(ext)) return <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
  if (ext === '.pdf') return <File className="w-5 h-5 text-red-400" />
  return <FileText className="w-5 h-5 text-blue-400" />
}

interface Props {
  files: File[]
  onChange: (files: File[]) => void
  maxFiles?: number
}

export default function FileDropzone({ files, onChange, maxFiles = 5 }: Props) {
  const onDrop = useCallback((accepted: File[]) => {
    const merged = [...files, ...accepted].slice(0, maxFiles)
    onChange(merged)
  }, [files, onChange, maxFiles])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: ACCEPT, maxFiles, maxSize: 50 * 1024 * 1024,
  })

  const remove = (i: number) => onChange(files.filter((_, idx) => idx !== i))

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all',
          isDragActive
            ? 'border-brand-500 bg-brand-50 scale-[1.01]'
            : 'border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50'
        )}
      >
        <input {...getInputProps()} />
        <div className={cn(
          'w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center transition-colors',
          isDragActive ? 'bg-brand-500/20' : 'bg-slate-100'
        )}>
          <Upload className={cn('w-8 h-8', isDragActive ? 'text-brand-500' : 'text-slate-400')} />
        </div>
        <p className="text-base font-heading font-semibold text-slate-700 mb-1">
          {isDragActive ? 'Drop files here…' : 'Drag & drop documents here'}
        </p>
        <p className="text-sm text-slate-500 mb-3">or click to browse</p>
        <p className="text-xs text-slate-400">
          PDF, DOCX, XLSX, XLS, CSV — up to 50 MB each — max {maxFiles} files
        </p>
      </div>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file, i) => {
            const ext = '.' + file.name.split('.').pop()!.toLowerCase()
            return (
              <li key={i} className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl">
                <FileIcon ext={ext} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                  <p className="text-xs text-slate-400">{formatBytes(file.size)}</p>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); remove(i) }}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
