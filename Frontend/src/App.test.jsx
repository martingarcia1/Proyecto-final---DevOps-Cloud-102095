import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App.jsx'

const result = { compute: 72, storage: 10, total: 82, alwaysOnTotal: 154, savings: 72 }
const respond = (status, body) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
const calculate = () => fireEvent.click(screen.getByRole('button', { name: 'Calcular costo' }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('envía números a la API y muestra el total y el ahorro', async () => {
  respond(200, result)
  render(<App />)
  fireEvent.change(screen.getByLabelText('Instancias'), { target: { value: '2' } })
  calculate()
  expect((await screen.findByTestId('total')).textContent).toContain('82.00')
  expect(screen.getByTestId('savings').textContent).toContain('72.00')
  const [url, options] = fetch.mock.calls[0]
  expect(url).toBe('/api/estimate')
  expect(JSON.parse(options.body).instances).toBe(2)
})

it('muestra el mensaje de validación de la API', async () => {
  respond(400, { error: 'El campo vcpu debe ser válido.' })
  render(<App />)
  calculate()
  expect((await screen.findByRole('alert')).textContent).toContain('El campo vcpu debe ser válido.')
})

it('si la API no responde, avisa y conserva los datos', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
  render(<App />)
  fireEvent.change(screen.getByLabelText('Instancias'), { target: { value: '7' } })
  calculate()
  expect((await screen.findByRole('alert')).textContent).toContain('No se pudo conectar')
  expect(screen.getByLabelText('Instancias').value).toBe('7')
})

it('si el proxy devuelve HTML, muestra un error comprensible', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<h1>502</h1>', { status: 502 })))
  render(<App />)
  calculate()
  expect((await screen.findByRole('alert')).textContent).toContain('no está disponible')
})

it('aclara que las tarifas son ficticias', () => {
  render(<App />)
  expect(screen.getByText(/tarifas ficticias/i)).toBeTruthy()
})
