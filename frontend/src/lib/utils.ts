import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function statusColor(status: string): string {
  switch (status) {
    case 'complete': return 'text-emerald-600 bg-emerald-50'
    case 'failed': return 'text-red-600 bg-red-50'
    case 'queued': return 'text-slate-500 bg-slate-100'
    default: return 'text-amber-600 bg-amber-50'
  }
}
