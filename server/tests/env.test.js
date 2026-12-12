import { describe, expect, test } from '@jest/globals'
import { readEnvironment } from '../src/config/env.js'

const mongoUri = 'mongodb://localhost:27017/supportflow'

describe('startup environment', () => {
  test('accepts a MongoDB URI and uses the default port', () => {
    expect(readEnvironment({ MONGODB_URI: mongoUri })).toEqual({ mongoUri, port: 3000 })
  })

  test('accepts an Atlas-style URI and an explicit port', () => {
    const atlasUri = 'mongodb+srv://example.invalid/supportflow'
    expect(readEnvironment({ MONGODB_URI: atlasUri, PORT: '3001' })).toEqual({
      mongoUri: atlasUri,
      port: 3001,
    })
  })

  test.each([undefined, '', '  ', 'invalid-value-with-private-details'])(
    'rejects missing or invalid MongoDB configuration (%#)',
    (value) => {
      expect(() => readEnvironment({ MONGODB_URI: value })).toThrow(
        /^MONGODB_URI must be a MongoDB connection URI\.$/,
      )
    },
  )

  test.each(['', '0', '65536', '3.5', '3e3', ' 3000'])('rejects port %j', (port) => {
    expect(() => readEnvironment({ MONGODB_URI: mongoUri, PORT: port })).toThrow(
      /^PORT must be an integer from 1 to 65535\.$/,
    )
  })
})
