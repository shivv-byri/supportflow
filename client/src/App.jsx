import { useEffect, useState } from 'react'

const messages = {
  checking: 'Checking the API…',
  ready: 'API and database are available.',
  unavailable: 'The API is up. The database is temporarily unavailable.',
  failed: 'The readiness check failed.',
}

export default function App() {
  const [status, setStatus] = useState('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function checkReadiness() {
      try {
        const response = await fetch('/api/health/ready', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        })
        const { status: healthStatus } = await response.json()
        if (controller.signal.aborted) return

        if (response.ok && healthStatus === 'ready') {
          setStatus('ready')
        } else if (response.status === 503 && healthStatus === 'unavailable') {
          setStatus('unavailable')
        } else {
          setStatus('failed')
        }
      } catch {
        if (!controller.signal.aborted) setStatus('failed')
      }
    }

    checkReadiness()
    return () => controller.abort()
  }, [attempt])

  function retry() {
    setStatus('checking')
    setAttempt((previousAttempt) => previousAttempt + 1)
  }

  return (
    <main>
      <h1>SupportFlow</h1>
      <p role="status">{messages[status]}</p>
      <button type="button" onClick={retry} disabled={status === 'checking'}>
        Check again
      </button>
    </main>
  )
}
