#!/usr/bin/env bash
# Uso: scripts/smoke-test.sh [url]
set -euo pipefail
URL=${1:-http://localhost:8080}
fail() { echo "FALLO: $1" >&2; exit 1; }

# El Ingress puede tardar unos segundos en registrar las rutas.
curl -fsS --max-time 5 --retry 20 --retry-delay 2 --retry-all-errors "$URL/" 2>/dev/null \
  | grep -q 'Calculadora de costos cloud' || fail "el frontend no responde"
echo "OK: frontend"

body='{"instances":2,"vcpu":2,"memoryGb":4,"hoursPerDay":12,"storageGb":50}'
curl -fsS --max-time 5 --retry 10 --retry-delay 2 --retry-all-errors \
  -H 'Content-Type: application/json' -d "$body" "$URL/api/estimate" 2>/dev/null \
  | grep -q '"total":82,' || fail "la API no calculó el total esperado"
echo "OK: cálculo de la API"

code=$(curl -s --max-time 5 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' "$URL/api/estimate")
[ "$code" = 400 ] || fail "la API respondió $code a datos inválidos"
echo "OK: validación de datos"

if curl -s --max-time 5 "$URL/metrics" | grep -q http_request_duration; then
  fail "/metrics está expuesto por el Ingress"
fi
echo "OK: métricas no expuestas"
