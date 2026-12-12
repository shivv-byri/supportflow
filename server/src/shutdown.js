export function installShutdownHandlers(
  server,
  disconnectDatabase,
  {
    httpGraceMs = 5_000,
    totalTimeoutMs = 10_000,
    signals = process,
    exit = (code) => process.exit(code),
  } = {},
) {
  let stopping = false

  function stopServer() {
    if (stopping) return
    stopping = true

    let finished = false

    function finish(code) {
      if (finished) return
      finished = true
      clearTimeout(httpTimer)
      clearTimeout(deadline)
      exit(code)
    }

    const httpTimer = setTimeout(() => {
      console.warn('SupportFlow HTTP grace period expired. Closing active connections.')
      server.closeAllConnections()
    }, httpGraceMs)

    // The total deadline includes both HTTP draining and database cleanup.
    const deadline = setTimeout(() => {
      console.error('SupportFlow shutdown deadline expired.')
      finish(1)
    }, totalTimeoutMs)

    server.close(async () => {
      clearTimeout(httpTimer)
      if (finished) return

      try {
        await disconnectDatabase()
      } catch {
        if (finished) return
        console.error('SupportFlow could not close its database connection.')
        finish(1)
        return
      }

      finish(0)
    })
  }

  signals.on('SIGINT', stopServer)
  signals.on('SIGTERM', stopServer)
}
