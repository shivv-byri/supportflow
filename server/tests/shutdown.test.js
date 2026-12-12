import { EventEmitter, once } from 'node:events'
import { createServer } from 'node:http'
import { afterEach, expect, jest, test } from '@jest/globals'
import { installShutdownHandlers } from '../src/shutdown.js'

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return `http://127.0.0.1:${server.address().port}`
}

function shutdownFixture(server, disconnectDatabase, timeouts) {
  const signals = new EventEmitter()
  const exited = Promise.withResolvers()
  const exit = jest.fn(exited.resolve)
  installShutdownHandlers(server, disconnectDatabase, { signals, exit, ...timeouts })
  return { signals, exit, exited: exited.promise }
}

test('stops new connections, drains an active response, then waits for MongoDB cleanup', async () => {
  const requestStarted = Promise.withResolvers()
  const databaseStarted = Promise.withResolvers()
  const databaseClosed = Promise.withResolvers()
  const server = createServer((_request, response) => requestStarted.resolve(response))
  const disconnectDatabase = jest.fn(() => {
    databaseStarted.resolve()
    return databaseClosed.promise
  })
  const forceClose = jest.spyOn(server, 'closeAllConnections')
  const { signals, exit, exited } = shutdownFixture(server, disconnectDatabase)
  const url = await listen(server)
  const response = fetch(url, { signal: AbortSignal.timeout(2_000) })

  try {
    const activeResponse = await requestStarted.promise
    signals.emit('SIGTERM')
    expect(server.listening).toBe(false)
    expect(disconnectDatabase).not.toHaveBeenCalled()

    activeResponse.end('completed')
    expect(await (await response).text()).toBe('completed')
    await databaseStarted.promise
    expect(disconnectDatabase).toHaveBeenCalledTimes(1)
    expect(exit).not.toHaveBeenCalled()

    databaseClosed.resolve()
    await exited
    expect(exit).toHaveBeenCalledTimes(1)
    expect(exit).toHaveBeenCalledWith(0)
    expect(forceClose).not.toHaveBeenCalled()
  } finally {
    databaseClosed.resolve()
    if (server.listening) server.close()
    server.closeAllConnections()
  }
})

test('force-closes a real hung HTTP connection at the grace deadline and cleans up MongoDB', async () => {
  const requestStarted = Promise.withResolvers()
  const server = createServer(() => requestStarted.resolve())
  const disconnectDatabase = jest.fn()
  const forceClose = jest.spyOn(server, 'closeAllConnections')
  const log = jest.spyOn(console, 'warn').mockImplementation(() => {})
  const { signals, exit, exited } = shutdownFixture(server, disconnectDatabase, {
    httpGraceMs: 40,
    totalTimeoutMs: 2_000,
  })
  const url = await listen(server)
  const response = fetch(url, { signal: AbortSignal.timeout(2_500) })

  try {
    await requestStarted.promise
    signals.emit('SIGINT')
    expect(forceClose).not.toHaveBeenCalled()
    expect(disconnectDatabase).not.toHaveBeenCalled()

    await expect(response).rejects.toMatchObject({ name: 'TypeError' })
    await exited
    expect(forceClose).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledTimes(1)
    expect(disconnectDatabase).toHaveBeenCalledTimes(1)
    expect(exit).toHaveBeenCalledTimes(1)
    expect(exit).toHaveBeenCalledWith(0)
  } finally {
    if (server.listening) server.close()
    server.closeAllConnections()
  }
})

test('multiple SIGINT and SIGTERM events do not repeat HTTP close or database cleanup', async () => {
  jest.useFakeTimers()
  const server = { close: jest.fn(), closeAllConnections: jest.fn() }
  const disconnectDatabase = jest.fn()
  const { signals, exit } = shutdownFixture(server, disconnectDatabase)

  signals.emit('SIGINT')
  signals.emit('SIGINT')
  signals.emit('SIGTERM')
  expect(server.close).toHaveBeenCalledTimes(1)
  await server.close.mock.calls[0][0]()
  signals.emit('SIGTERM')

  expect(disconnectDatabase).toHaveBeenCalledTimes(1)
  expect(exit).toHaveBeenCalledTimes(1)
  expect(exit).toHaveBeenCalledWith(0)
  expect(jest.getTimerCount()).toBe(0)
})

test('reports database cleanup errors without logging the underlying error', async () => {
  jest.useFakeTimers()
  const server = { close: jest.fn(), closeAllConnections: jest.fn() }
  const disconnectDatabase = jest.fn().mockRejectedValue(new Error('private connection details'))
  const log = jest.spyOn(console, 'error').mockImplementation(() => {})
  const { signals, exit } = shutdownFixture(server, disconnectDatabase)

  signals.emit('SIGTERM')
  await server.close.mock.calls[0][0]()

  expect(log.mock.calls).toEqual([['SupportFlow could not close its database connection.']])
  expect(exit).toHaveBeenCalledTimes(1)
  expect(exit).toHaveBeenCalledWith(1)
  expect(jest.getTimerCount()).toBe(0)
})

test('exits at the total deadline if database cleanup hangs and ignores late completion', async () => {
  jest.useFakeTimers()
  const server = { close: jest.fn(), closeAllConnections: jest.fn() }
  const databaseClosed = Promise.withResolvers()
  const disconnectDatabase = jest.fn(() => databaseClosed.promise)
  const log = jest.spyOn(console, 'error').mockImplementation(() => {})
  const { signals, exit } = shutdownFixture(server, disconnectDatabase, {
    httpGraceMs: 500,
    totalTimeoutMs: 1_000,
  })

  signals.emit('SIGTERM')
  jest.advanceTimersByTime(400)
  const drained = server.close.mock.calls[0][0]()
  jest.advanceTimersByTime(599)
  expect(disconnectDatabase).toHaveBeenCalledTimes(1)
  expect(server.closeAllConnections).not.toHaveBeenCalled()
  expect(exit).not.toHaveBeenCalled()

  jest.advanceTimersByTime(1)
  expect(log.mock.calls).toEqual([['SupportFlow shutdown deadline expired.']])
  expect(exit).toHaveBeenCalledWith(1)

  databaseClosed.resolve()
  await drained
  expect(exit).toHaveBeenCalledTimes(1)
  expect(jest.getTimerCount()).toBe(0)
})

test('forces process exit if the HTTP server never reports that it drained', () => {
  jest.useFakeTimers()
  const server = { close: jest.fn(), closeAllConnections: jest.fn() }
  const disconnectDatabase = jest.fn()
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})
  const { signals, exit } = shutdownFixture(server, disconnectDatabase, {
    httpGraceMs: 500,
    totalTimeoutMs: 1_000,
  })

  signals.emit('SIGTERM')
  jest.advanceTimersByTime(500)
  expect(server.closeAllConnections).toHaveBeenCalledTimes(1)
  expect(exit).not.toHaveBeenCalled()

  jest.advanceTimersByTime(500)
  expect(exit).toHaveBeenCalledTimes(1)
  expect(exit).toHaveBeenCalledWith(1)
  expect(disconnectDatabase).not.toHaveBeenCalled()
  expect(jest.getTimerCount()).toBe(0)
})
