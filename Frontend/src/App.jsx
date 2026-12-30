import { useState } from 'react'
import { requestEstimate } from './api.js'
import './App.css'

const FIELDS = [
  { name: 'instances', label: 'Instancias', min: 1, max: 1000, step: 1 },
  { name: 'vcpu', label: 'vCPU por instancia', min: 0.25, max: 1024, step: 0.25 },
  { name: 'memoryGb', label: 'Memoria por instancia (GB)', min: 0.5, max: 1024, step: 0.5 },
  { name: 'hoursPerDay', label: 'Horas encendidas por día', min: 0, max: 24, step: 0.5 },
  { name: 'storageGb', label: 'Disco por instancia (GB)', min: 0, max: 100000, step: 1 },
]
const INITIAL = { instances: '2', vcpu: '2', memoryGb: '4', hoursPerDay: '12', storageGb: '50' }
const usd = (value) => `USD ${value.toFixed(2)}`

function App() {
  const [values, setValues] = useState(INITIAL)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function handleChange({ target }) {
    setValues((current) => ({ ...current, [target.name]: target.value }))
    // El resultado anterior ya no corresponde a los datos del formulario.
    setResult(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const input = Object.fromEntries(
        Object.entries(values).map(([name, value]) => [name, value === '' ? null : Number(value)]),
      )
      setResult(await requestEstimate(input))
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main>
      <header>
        <h1>Calculadora de costos cloud</h1>
        <p>Estima el gasto mensual y cuánto ahorras al apagar lo que no usas.</p>
      </header>

      <div className="layout">
        <form onSubmit={handleSubmit}>
          <fieldset disabled={loading}>
            <legend>Recursos</legend>
            {FIELDS.map(({ name, label, ...limits }) => (
              <div className="field" key={name}>
                <label htmlFor={name}>{label}</label>
                <input
                  id={name}
                  name={name}
                  type="number"
                  required
                  value={values[name]}
                  onChange={handleChange}
                  {...limits}
                />
              </div>
            ))}
            <button type="submit">{loading ? 'Calculando…' : 'Calcular costo'}</button>
          </fieldset>
        </form>

        <section aria-live="polite" aria-label="Resultado">
          {error && <p role="alert">{error}</p>}
          {!error && !result && <p className="empty">Completa los datos y calcula el costo.</p>}
          {result && (
            <>
              <h2>Costo mensual</h2>
              <p className="total" data-testid="total">{usd(result.total)}</p>
              <dl>
                <dt>Cómputo</dt><dd>{usd(result.compute)}</dd>
                <dt>Almacenamiento</dt><dd>{usd(result.storage)}</dd>
                <dt>Encendido 24/7</dt><dd>{usd(result.alwaysOnTotal)}</dd>
              </dl>
              <p className="savings" data-testid="savings">
                Ahorro por apagado: <strong>{usd(result.savings)}</strong>
              </p>
            </>
          )}
        </section>
      </div>

      <footer>Se usan tarifas ficticias y meses de 30 días. No reemplaza una cotización real.</footer>
    </main>
  )
}

export default App
