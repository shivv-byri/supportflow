import { once } from 'node:events'
import { createApp } from './app.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'
import { readEnvironment } from './config/env.js'

async function closeDatabase() {
  try {
    await disconnectDatabase()
  } catch {
    console.error('SupportFlow could not close its database connection.')
    process.exitCode = 1
  }
}

async function startServer() {
  let config
  try {
    config = readEnvironment()
  } catch (error) {
    // The configuration validator uses fixed messages without input values.
    console.error(error.message)
    process.exitCode = 1
    return
  }

  try {
    await connectDatabase(config.mongoUri)
  } catch {
    console.error('SupportFlow could not connect to MongoDB.')
    process.exitCode = 1
    await closeDatabase()
    return
  }

  const server = createApp().listen(config.port, '127.0.0.1')
  try {
    await once(server, 'listening')
  } catch {
    console.error('SupportFlow could not start its HTTP listener.')
    process.exitCode = 1
    await closeDatabase()
    return
  }

  let stopping = false
  function stopServer() {
    if (stopping) return
    stopping = true
    server.close(closeDatabase)
  }

  process.once('SIGINT', stopServer)
  process.once('SIGTERM', stopServer)
  console.log(`SupportFlow API listening on http://127.0.0.1:${config.port}.`)
}

await startServer()
