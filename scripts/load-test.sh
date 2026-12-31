#!/usr/bin/env bash
# Genera carga dentro del clúster hasta que el HPA agregue réplicas (máximo 3 minutos).
set -euo pipefail
cd "$(dirname "$0")/.."
KUBECONFIG=$(terraform -chdir=terraform/environments/local output -raw kubeconfig_path)
export KUBECONFIG

cleanup() { kubectl -n default delete pod carga --ignore-not-found --now >/dev/null; }
trap cleanup EXIT
cleanup

kubectl -n default run carga --image=busybox:1.37 --restart=Never -- sh -c '
  body="{\"instances\":2,\"vcpu\":2,\"memoryGb\":4,\"hoursPerDay\":12,\"storageGb\":50}"
  for i in 1 2 3 4 5 6; do
    while true; do
      wget -qO /dev/null --header "Content-Type: application/json" --post-data "$body" \
        http://backend.costos:3000/api/estimate
    done &
  done
  wait'

for _ in $(seq 18); do
  sleep 10
  kubectl -n costos get hpa backend --no-headers
  replicas=$(kubectl -n costos get hpa backend -o jsonpath='{.status.currentReplicas}')
  if [ "${replicas:-0}" -gt 2 ]; then
    echo "OK: el HPA escaló a $replicas réplicas"
    exit 0
  fi
done
echo "FALLO: el HPA no escaló" >&2
exit 1
