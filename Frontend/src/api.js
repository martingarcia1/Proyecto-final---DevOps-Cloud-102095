export async function requestEstimate(input) {
  let response
  try {
    response = await fetch('/api/estimate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  } catch {
    throw new Error('No se pudo conectar con el servicio. Inténtalo de nuevo.')
  }

  // Un proxy puede responder HTML si la API está caída.
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    throw new Error(body?.error ?? 'El servicio no está disponible. Inténtalo de nuevo.')
  }
  return body
}
