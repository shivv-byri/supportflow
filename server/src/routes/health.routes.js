import { Router } from 'express'
import { createReadinessHandler, getLiveness } from '../controllers/health.controller.js'

export function createHealthRouter(checkReadiness) {
  const router = Router()
  router.get('/live', getLiveness)
  router.get('/ready', createReadinessHandler(checkReadiness))
  return router
}
