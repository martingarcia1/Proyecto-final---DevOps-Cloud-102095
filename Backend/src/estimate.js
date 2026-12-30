// Tarifas ficticias en USD: sirven para comparar escenarios, no para presupuestar.
export const RATES = { vcpuHour: 0.04, memoryGbHour: 0.005, storageGbMonth: 0.1 }
const DAYS_PER_MONTH = 30

const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100

export function estimate({ instances, vcpu, memoryGb, hoursPerDay, storageGb }) {
  const hourly = instances * (vcpu * RATES.vcpuHour + memoryGb * RATES.memoryGbHour)
  const compute = round(hourly * hoursPerDay * DAYS_PER_MONTH)
  const storage = round(instances * storageGb * RATES.storageGbMonth)
  const total = round(compute + storage)
  const alwaysOnTotal = round(round(hourly * 24 * DAYS_PER_MONTH) + storage)
  return { compute, storage, total, alwaysOnTotal, savings: round(alwaysOnTotal - total) }
}
