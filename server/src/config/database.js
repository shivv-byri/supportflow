import mongoose from 'mongoose'

const readinessTimeoutMs = 1500

export async function connectDatabase(uri) {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  })
}

export async function disconnectDatabase() {
  await mongoose.disconnect()
}

export async function isDatabaseReady(connection = mongoose.connection) {
  if (connection.readyState !== mongoose.STATES.connected || !connection.db) {
    return false
  }

  try {
    const result = await connection.db.command(
      { ping: 1 },
      {
        readPreference: 'primary',
        signal: AbortSignal.timeout(readinessTimeoutMs),
      },
    )
    return result.ok === 1 && connection.readyState === mongoose.STATES.connected
  } catch {
    return false
  }
}
