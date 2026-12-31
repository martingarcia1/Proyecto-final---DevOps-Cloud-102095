import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'

const valid = { instances: 2, vcpu: 2, memoryGb: 4, hoursPerDay: 12, storageGb: 50 }
const post = (body) => request(createApp()).post('/api/estimate').send(body)

describe('POST /api/estimate', () => {
  it('calcula el costo mensual y el ahorro por apagado', async () => {
    const res = await post(valid)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ compute: 72, storage: 10, total: 82, alwaysOnTotal: 154, savings: 72 })
  })

  it('acepta los valores límite', async () => {
    expect((await post({ ...valid, hoursPerDay: 0, storageGb: 0 })).body.total).toBe(0)
    expect((await post({ ...valid, hoursPerDay: 24 })).body.savings).toBe(0)
  })

  it.each([
    ['instances negativo', { ...valid, instances: -1 }, 'instances'],
    ['instances decimal', { ...valid, instances: 1.5 }, 'instances'],
    ['vcpu con texto', { ...valid, vcpu: 'abc' }, 'vcpu'],
    ['memoryGb en cero', { ...valid, memoryGb: 0 }, 'memoryGb'],
    ['más de 24 horas por día', { ...valid, hoursPerDay: 25 }, 'hoursPerDay'],
    ['storageGb ausente', { ...valid, storageGb: undefined }, 'storageGb'],
  ])('rechaza %s', async (_name, body, field) => {
    const res = await post(body)
    expect(res.status).toBe(400)
    expect(res.body.error).toContain(field)
  })

  it('responde 400 en JSON ante un cuerpo mal formado, sin stack trace', async () => {
    const res = await request(createApp())
      .post('/api/estimate').set('Content-Type', 'application/json').send('{mal')
    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'El cuerpo debe ser un JSON válido.' })
  })

  it('responde 400 si no hay cuerpo', async () => {
    const res = await request(createApp()).post('/api/estimate')
    expect(res.status).toBe(400)
    expect(res.body.error).toEqual(expect.any(String))
  })
})

describe('operación', () => {
  it.each(['/healthz', '/readyz'])('%s responde 200', async (path) => {
    expect((await request(createApp()).get(path)).status).toBe(200)
  })

  it('expone métricas con la ruta y el estado', async () => {
    const app = createApp()
    await request(app).post('/api/estimate').send(valid)
    const res = await request(app).get('/metrics')
    expect(res.status).toBe(200)
    expect(res.text).toMatch(/http_request_duration_seconds_count\{method="POST",route="\/api\/estimate",status="200"\} 1/)
  })

  it('responde 404 en JSON a rutas desconocidas', async () => {
    const res = await request(createApp()).get('/no-existe')
    expect(res.status).toBe(404)
    expect(res.body.error).toEqual(expect.any(String))
  })
})
