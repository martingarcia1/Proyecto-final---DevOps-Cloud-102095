const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

const RULES = {
  instances: [(v) => Number.isInteger(v) && v >= 1 && v <= 1000, 'un entero entre 1 y 1000'],
  vcpu: [(v) => v > 0 && v <= 1024, 'un número mayor que 0 y hasta 1024'],
  memoryGb: [(v) => v > 0 && v <= 1024, 'un número mayor que 0 y hasta 1024'],
  hoursPerDay: [(v) => v >= 0 && v <= 24, 'un número entre 0 y 24'],
  storageGb: [(v) => v >= 0 && v <= 100000, 'un número entre 0 y 100000'],
}

// Devuelve el mensaje del primer error, o null si los datos son válidos.
export function validateInput(input) {
  for (const [field, [isValid, expected]] of Object.entries(RULES)) {
    const value = input?.[field]
    if (!isNumber(value) || !isValid(value)) return `El campo ${field} debe ser ${expected}.`
  }
  return null
}
