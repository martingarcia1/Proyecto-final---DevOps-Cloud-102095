import express from 'express'
import client from 'prom-client'
import { estimate } from './estimate.js'
import { validateInput } from './validate.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')

  const register = new client.Registry()
  client.collectDefaultMetrics({ register })
  const duration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duración de las peticiones HTTP en segundos',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
    registers: [register],
  })

  app.use((req, res, next) => {
    const stop = duration.startTimer()
    res.on('finish', () => {
      // Las rutas desconocidas comparten etiqueta para no crear series sin límite.
      const route = req.route?.path ?? 'other'
      stop({ method: req.method, route, status: res.statusCode })
    })
    next()
  })

  app.get('/healthz', (_req, res) => res.json({ status: 'ok' }))
  app.get('/readyz', (_req, res) => res.json({ status: 'ready' }))
  app.get('/metrics', async (_req, res) => {
    res.type(register.contentType).send(await register.metrics())
  })

  app.post('/api/estimate', express.json({ limit: '10kb' }), (req, res) => {
    const error = validateInput(req.body)
    if (error) return res.status(400).json({ error })
    res.json(estimate(req.body))
  })

  app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'El cuerpo debe ser un JSON válido.' })
    }
    if (err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: 'Petición inválida.' })
    }
    console.error(err)
    res.status(500).json({ error: 'Error interno.' })
  })

  return app
}
