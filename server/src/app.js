import express from 'express'
import { isDatabaseReady } from './config/database.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { createHealthRouter } from './routes/health.routes.js'

export function createApp({ checkReadiness = isDatabaseReady } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api/health', createHealthRouter(checkReadiness))
  app.use(notFound)
  app.use(errorHandler)
  return app
}
