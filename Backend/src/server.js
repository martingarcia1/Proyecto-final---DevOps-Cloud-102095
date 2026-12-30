import { createApp } from './app.js'

const port = Number(process.env.PORT ?? 3000)
const server = createApp().listen(port, () => console.log(`API escuchando en el puerto ${port}`))

// Kubernetes envía SIGTERM: se terminan las peticiones en curso antes de salir.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => process.exit(0)))
}
