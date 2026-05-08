import { useSSE } from '@/hooks/useSSE'
import { CheckCircle, XCircle, Loader2, AlertTriangle, Circle } from 'lucide-react'
import { cn } from '@/lib/utils'

const STAGES = [
  { key: 'parsing', label: 'Parse' },
  { key: 'cleaning', label: 'Clean' },
  { key: 'restructuring', label: 'AI Restructure' },
  { key: 'reviewing', label: 'Quality Review' },
  { key: 'chunking', label: 'Chunk' },
  { key: 'embedding', label: 'Embed' },
]

interface Props {
  documentUuid: string
  onComplete?: () => void
}

export default function ProcessingStatus({ documentUuid, onComplete }: Props) {
  const { events, isDone } = useSSE(documentUuid)

  const stageStatus: Record<string, { status: string; message: string }> = {}
  let currentStage = ''
  for (const ev of events) {
    if (ev.stage !== 'done' && ev.stage !== 'error') {
      stageStatus[ev.stage] = { status: ev.status, message: ev.message }
      if (ev.status === 'running') currentStage = ev.stage
    }
  }

  const hasFailed = events.some((e) => e.status === 'error')
  const isComplete = isDone && !hasFailed

  if (isDone && onComplete) {
    setTimeout(onComplete, 800)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        {STAGES.map((stage, i) => {
          const s = stageStatus[stage.key]
          const status = s?.status
          const isActive = stage.key === currentStage && !isDone

          return (
            <div key={stage.key} className="flex items-center">
              <div className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all',
                status === 'done' ? 'bg-emerald-100 text-emerald-700' :
                isActive ? 'bg-blue-100 text-blue-700 animate-pulse' :
                status === 'error' ? 'bg-red-100 text-red-700' :
                status === 'warning' ? 'bg-amber-100 text-amber-700' :
                'bg-slate-100 text-slate-400'
              )}>
                {status === 'done' ? <CheckCircle className="w-3.5 h-3.5" /> :
                 isActive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> :
                 status === 'error' ? <XCircle className="w-3.5 h-3.5" /> :
                 status === 'warning' ? <AlertTriangle className="w-3.5 h-3.5" /> :
                 <Circle className="w-3.5 h-3.5" />}
                {stage.label}
              </div>
              {i < STAGES.length - 1 && (
                <div className={cn(
                  'w-6 h-0.5 mx-1 rounded',
                  status === 'done' ? 'bg-emerald-300' : 'bg-slate-200'
                )} />
              )}
            </div>
          )
        })}
      </div>

      {/* Latest message */}
      {events.length > 0 && (
        <p className={cn(
          'text-xs font-mono px-3 py-2 rounded-lg',
          hasFailed ? 'bg-red-50 text-red-600' :
          isComplete ? 'bg-emerald-50 text-emerald-700' :
          'bg-slate-50 text-slate-600'
        )}>
          {events[events.length - 1].message}
        </p>
      )}
    </div>
  )
}
