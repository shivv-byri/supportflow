import { describe, expect, jest, test } from '@jest/globals'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { isDatabaseReady } from '../src/config/database.js'

const { connected, connecting, disconnected } = mongoose.STATES

describe('health endpoints', () => {
  test('returns liveness independently of the database', async () => {
    const checkReadiness = jest.fn().mockResolvedValue(false)

    await request(createApp({ checkReadiness }))
      .get('/api/health/live')
      .expect('Cache-Control', 'no-store')
      .expect('Content-Type', /json/)
      .expect(200, { status: 'alive' })
    expect(checkReadiness).not.toHaveBeenCalled()
  })

  test('reports readiness after MongoDB answers a ping', async () => {
    const command = jest.fn().mockResolvedValue({ ok: 1 })
    const connection = { readyState: connected, db: { command } }
    const app = createApp({ checkReadiness: () => isDatabaseReady(connection) })

    await request(app)
      .get('/api/health/ready')
      .expect('Cache-Control', 'no-store')
      .expect(200, { status: 'ready' })
    expect(command).toHaveBeenCalledWith(
      { ping: 1 },
      { readPreference: 'primary', signal: expect.any(AbortSignal) },
    )
  })

  test('reports unavailability when the default Mongoose connection is disconnected', async () => {
    await request(createApp())
      .get('/api/health/ready')
      .expect('Cache-Control', 'no-store')
      .expect(503, { status: 'unavailable' })
  })

  test('reports unavailability before establishing a MongoDB connection', async () => {
    const command = jest.fn()
    const connection = { readyState: connecting, db: { command } }
    const app = createApp({ checkReadiness: () => isDatabaseReady(connection) })

    await request(app).get('/api/health/ready').expect(503, { status: 'unavailable' })
    expect(command).not.toHaveBeenCalled()
  })

  test('reflects a failed ping and recovery on the same connection', async () => {
    const command = jest.fn()
      .mockResolvedValueOnce({ ok: 1 })
      .mockRejectedValueOnce(new Error('private driver details'))
      .mockResolvedValueOnce({ ok: 1 })
    const connection = { readyState: connected, db: { command } }
    const app = createApp({ checkReadiness: () => isDatabaseReady(connection) })

    await request(app).get('/api/health/ready').expect(200, { status: 'ready' })
    await request(app).get('/api/health/ready').expect(503, { status: 'unavailable' })
    await request(app).get('/api/health/live').expect(200, { status: 'alive' })
    await request(app).get('/api/health/ready').expect(200, { status: 'ready' })
  })

  test('returns unavailable if the connection drops during a successful ping', async () => {
    const connection = { readyState: connected }
    connection.db = {
      async command() {
        connection.readyState = disconnected
        return { ok: 1 }
      },
    }
    const app = createApp({ checkReadiness: () => isDatabaseReady(connection) })

    await request(app).get('/api/health/ready').expect(503, { status: 'unavailable' })
  })

  test('returns unavailable when the probe exceeds its time budget', async () => {
    const connection = {
      readyState: connected,
      db: {
        command(_command, { signal }) {
          return new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true })
          })
        },
      },
    }
    const app = createApp({ checkReadiness: () => isDatabaseReady(connection) })

    await request(app)
      .get('/api/health/ready')
      .timeout(4000)
      .expect(503, { status: 'unavailable' })
  })
})

describe('centralized error handling', () => {
  test('returns a JSON 404 for an unknown route', async () => {
    await request(createApp()).get('/api/missing').expect(404, {
      error: { code: 'NOT_FOUND', message: 'Route not found.' },
    })
  })

  test('sanitizes unexpected errors in responses and logs', async () => {
    const logError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const checkReadiness = jest.fn().mockRejectedValue(new Error('private connection details'))

    try {
      await request(createApp({ checkReadiness })).get('/api/health/ready').expect(500, {
        error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
      })
      expect(logError.mock.calls).toEqual([['SupportFlow request failed.']])
    } finally {
      logError.mockRestore()
    }
  })
})
