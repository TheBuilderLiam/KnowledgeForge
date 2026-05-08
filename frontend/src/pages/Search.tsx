import { useState } from 'react'
import { Search as SearchIcon, Loader2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import SourceCitation from '@/components/SourceCitation'
import api from '@/lib/api'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ answer: string; sources: any[] } | null>(null)
  const [error, setError] = useState('')

  const search = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const { data } = await api.get('/search', {
        params: { q: query, department: department || undefined, n: 8 },
      })
      setResult(data)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-heading font-bold text-slate-900">Knowledge Search</h1>
        <p className="text-sm text-slate-500 mt-1">Ask questions about your SOPs — AI-powered answers with source citations</p>
      </div>

      {/* Search bar */}
      <form onSubmit={search} className="relative mb-4">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="How do we handle month-end closing procedures?"
              className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 shadow-sm"
            />
          </div>
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Department filter"
            className="w-48 px-4 py-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 shadow-sm"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-6 py-3.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-colors disabled:opacity-50 flex items-center gap-2 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <SearchIcon className="w-4 h-4" />}
            Search
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
          {error}
        </div>
      )}

      {loading && (
        <div className="text-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500 mx-auto mb-3" />
          <p className="text-sm text-slate-500">Searching knowledge base…</p>
        </div>
      )}

      {result && !loading && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Answer */}
          <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-6">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-4">Answer</p>
            <div className="prose prose-sm prose-slate max-w-none">
              <ReactMarkdown>{result.answer}</ReactMarkdown>
            </div>
          </div>

          {/* Sources */}
          <div className="lg:col-span-2">
            <SourceCitation sources={result.sources} />
          </div>
        </div>
      )}

      {!result && !loading && !error && (
        <div className="text-center py-20">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-100 flex items-center justify-center">
            <SearchIcon className="w-8 h-8 text-slate-300" />
          </div>
          <p className="text-lg font-heading font-semibold text-slate-400">Search your knowledge base</p>
          <p className="text-sm text-slate-400 mt-1">Ask any question about your uploaded SOPs</p>
        </div>
      )}
    </div>
  )
}
