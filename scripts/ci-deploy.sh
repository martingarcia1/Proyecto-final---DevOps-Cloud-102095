#!/usr/bin/env bash
# Uso: scripts/ci-deploy.sh <imagen-backend> <imagen-frontend>
# Crea un clúster temporal, despliega, prueba, ejecuta el DAST y destruye el clúster.
set -euo pipefail
cd "$(dirname "$0")/.."
TF=terraform/environments/local
mkdir -p evidence zap
chmod 777 zap   # ZAP escribe el reporte con otro usuario

finish() {
  code=$?
  set +e
  export KUBECONFIG="$PWD/$TF/kubeconfig"
  kubectl get nodes -o wide > evidence/nodes.txt
  kubectl get pods -A -o wide > evidence/pods.txt
  kubectl -n costos get deployments,services,ingress,hpa,cronjobs > evidence/app.txt
  kubectl -n costos logs -l app=backend --tail=200 --prefix > evidence/backend.log
  kubectl get events -A --sort-by=.lastTimestamp > evidence/events.txt
  cat evidence/app.txt
  echo "==> Destruyendo el clúster temporal"
  terraform -chdir=$TF destroy -auto-approve -no-color || code=1
  exit "$code"
}
trap finish EXIT

echo "==> Provisionando con Terraform"
terraform -chdir=$TF init -lockfile=readonly -no-color
terraform -chdir=$TF apply -auto-approve -no-color

scripts/deploy.sh "$1" "$2"
scripts/smoke-test.sh http://localhost:8080 | tee evidence/smoke-test.txt
scripts/load-test.sh | tee evidence/hpa.txt

echo "==> OWASP ZAP (DAST)"
cp .zap/rules.tsv zap/rules.tsv
docker run --rm --network host -v "$PWD/zap:/zap/wrk" ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://localhost:8080 -c rules.tsv -I -r zap.html -J zap.json | tee evidence/zap.txt
