import { Router } from 'express'

export function createHealthRoutes(probeDatabase: () => Promise<void>) {
  const router = Router()

  router.get('/', async (_req, res) => {
    try {
      await probeDatabase()
      res.json({ status: 'ok', db: 'ok' })
    } catch (err) {
      console.log('health: banco fora', err)
      res.status(503).json({ error: 'db_unavailable', message: 'Banco de dados não responde' })
    }
  })

  return router
}
