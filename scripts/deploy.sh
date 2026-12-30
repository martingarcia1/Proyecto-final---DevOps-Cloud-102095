#!/usr/bin/env bash
# Uso: scripts/deploy.sh <imagen-backend> <imagen-frontend>
# Instala la plataforma y la aplicación en kind. Se puede ejecutar varias veces.
set -euo pipefail

BACKEND_IMAGE=${1:?Falta la imagen del backend}
FRONTEND_IMAGE=${2:?Falta la imagen del frontend}
cd "$(dirname "$0")/.."

KUBECONFIG=$(terraform -chdir=terraform/environments/local output -raw kubeconfig_path)
CLUSTER=$(terraform -chdir=terraform/environments/local output -raw cluster_name)
export KUBECONFIG

echo "==> Cargando imágenes en $CLUSTER"
kind load docker-image "$BACKEND_IMAGE" "$FRONTEND_IMAGE" --name "$CLUSTER"

chart() { # nombre chart repositorio versión namespace valores
  echo "==> Instalando $1"
  helm upgrade --install "$1" "$2" --repo "$3" --version "$4" \
    --namespace "$5" --create-namespace --values "$6" --wait --timeout 12m >/dev/null
}

kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
if ! kubectl -n monitoring get secret grafana-admin >/dev/null 2>&1; then
  # Contraseña aleatoria: nunca se guarda en el repositorio.
  kubectl -n monitoring create secret generic grafana-admin \
    --from-literal=admin-user=admin --from-literal=admin-password="$(openssl rand -hex 16)"
fi

# Los charts son independientes: se instalan en paralelo.
pids=()
chart traefik traefik https://traefik.github.io/charts 43.4.0 traefik k8s/platform/traefik.yaml &
pids+=($!)
chart metrics-server metrics-server https://kubernetes-sigs.github.io/metrics-server/ 3.14.0 kube-system k8s/platform/metrics-server.yaml &
pids+=($!)
chart monitoring kube-prometheus-stack https://prometheus-community.github.io/helm-charts 96.13.1 monitoring k8s/monitoring/values.yaml &
pids+=($!)
for pid in "${pids[@]}"; do wait "$pid"; done

echo "==> Desplegando la aplicación"
kubectl kustomize k8s/app \
  | sed -e "s|image: costos-backend:dev|image: $BACKEND_IMAGE|" \
        -e "s|image: costos-frontend:dev|image: $FRONTEND_IMAGE|" \
  | kubectl apply -f -
kubectl apply -k k8s/monitoring

for app in backend frontend; do
  # Si el apagado programado dejó la aplicación en 0, se vuelve a encender.
  if [ "$(kubectl -n costos get deployment "$app" -o jsonpath='{.spec.replicas}')" = 0 ]; then
    kubectl -n costos scale deployment "$app" --replicas=2
  fi
  kubectl -n costos rollout status deployment "$app" --timeout=180s
done
echo "==> Listo: $(terraform -chdir=terraform/environments/local output -raw app_url)"
