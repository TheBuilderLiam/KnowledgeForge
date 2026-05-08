import { useEffect, useRef, useState } from 'react'

export interface SSEEvent {
  document_uuid: string
  stage: string
  status: string
  message: string
  type?: string
}

export function useSSE(documentUuid: string | null) {
  const [events, setEvents] = useState<SSEEvent[]>([])
  const [isDone, setIsDone] = useState(false)
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    if (!documentUuid) return
    setEvents([])
    setIsDone(false)

    const token = localStorage.getItem('access_token')
    const url = `/api/v1/documents/stream/${documentUuid}?token=${token}`
    const es = new EventSource(url)
    esRef.current = es

    es.onmessage = (e) => {
      try {
        const data: SSEEvent = JSON.parse(e.data)
        if (data.type === 'ping') return
        setEvents((prev) => [...prev, data])
        if (data.status === 'done' || data.status === 'error') {
          setIsDone(true)
          es.close()
        }
      } catch {}
    }

    es.onerror = () => {
      setIsDone(true)
      es.close()
    }

    return () => {
      es.close()
    }
  }, [documentUuid])

  return { events, isDone }
}
