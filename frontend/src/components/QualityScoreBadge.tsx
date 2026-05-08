import { cn } from '@/lib/utils'

interface Props { score: number; size?: 'sm' | 'md' }

export default function QualityScoreBadge({ score, size = 'md' }: Props) {
  if (!score) return <span className="text-slate-400 text-xs">—</span>

  const color =
    score >= 4.5 ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
    score >= 3.5 ? 'bg-blue-100 text-blue-700 border-blue-200' :
    score >= 2.5 ? 'bg-amber-100 text-amber-700 border-amber-200' :
    'bg-red-100 text-red-700 border-red-200'

  const stars = Math.round(score)

  return (
    <span className={cn(
      'inline-flex items-center gap-1 border rounded-full font-mono font-medium',
      size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
      color
    )}>
      {'★'.repeat(stars)}{'☆'.repeat(5 - stars)}
      <span className="ml-1">{score.toFixed(1)}</span>
    </span>
  )
}
