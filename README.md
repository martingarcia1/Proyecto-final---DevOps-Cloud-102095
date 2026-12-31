# Calculadora de costos cloud: pipeline DevOps

[![Pipeline](https://gitlab.com/martin-garcia-group/proyecto-final-devops/badges/main/pipeline.svg)](https://gitlab.com/martin-garcia-group/proyecto-final-devops/-/pipelines)

Aplicación web que estima el gasto mensual de un conjunto de servidores y cuánto se ahorra al apagarlos cuando no se usan. Es el proyecto final del curso DevOps Cloud: lo importante es el camino automatizado desde el código hasta Kubernetes.

Las tarifas son ficticias. La aplicación no reemplaza una cotización real.

## Arquitectura

```mermaid
flowchart LR
  subgraph CI[GitLab CI]
    T[Pruebas y lint] --> I[Imágenes Docker]
    V[Validar Terraform] --> I
    S[Semgrep: SAST] --> I
    I --> K[Terraform crea kind] --> D[Despliegue y smoke test] --> H[Prueba del HPA] --> Z[OWASP ZAP: DAST] --> X[Destruir clúster]
  end
  I --> G[(Registro de GitLab)]
```

```mermaid
flowchart LR
  U[Usuario] -->|localhost:8080| R[Traefik Ingress]
  R -->|/| F[Frontend: React y nginx]
  R -->|/api| B[Backend: Node.js]
  P[Prometheus] -->|/metrics| B
  GR[Grafana] --> P
```

| Carpeta | Contenido |
|---|---|
| `Backend/`, `Frontend/` | Aplicación, pruebas y Dockerfiles multi-stage |
| `terraform/` | Módulos `kind-cluster` y `aws-eks`, y un entorno para cada uno |
| `k8s/` | Manifiestos de la aplicación, la plataforma y el monitoreo |
| `scripts/` | Despliegue, smoke test y prueba de carga |
| `.gitlab-ci.yml`, `ci/` | Pipeline principal, en GitLab CI |
| `.github/workflows/` | Pipeline equivalente para GitHub Actions |

## Alcance del despliegue

- **kind (`environments/local`)**: se aplica de verdad, tanto en el equipo como en cada ejecución del pipeline.
- **AWS EKS (`environments/aws`)**: define red, clúster y nodos Spot. **Solo se valida; no se desplegó**, para no generar costos.

## Requisitos

- Docker con al menos 4 GB de memoria y unos 10 GB de disco libres. Con 8 GB de RAM en el equipo, cerrar los demás programas
- Node.js 22, Terraform 1.10 o superior, kind 0.33, Helm 4 y kubectl
- Bash. En Windows, usar Git Bash

## Ejecución local

Con Docker Compose:

```bash
docker compose up --build --wait
# Abrir http://localhost:8080
docker compose down
```

Para desarrollar, en dos terminales:

```bash
cd Backend && npm ci && npm run dev
cd Frontend && npm ci && npm run dev
```

Pruebas: `npm test` en cada carpeta.

## Despliegue en Kubernetes

Docker Compose usa el mismo puerto 8080: detenerlo antes.

```bash
docker compose build
terraform -chdir=terraform/environments/local init
terraform -chdir=terraform/environments/local apply
scripts/deploy.sh costos-backend:dev costos-frontend:dev
```

Por defecto se crea un solo nodo. En equipos con más recursos se pueden agregar workers con `-var worker_count=2`.

La primera vez descarga varias imágenes y puede tardar. Para publicar un cambio de código, usar una etiqueta nueva: con la misma etiqueta, Kubernetes no reinicia los pods.

## Validación

```bash
scripts/smoke-test.sh
export KUBECONFIG="$(terraform -chdir=terraform/environments/local output -raw kubeconfig_path)"
kubectl -n costos get deployments,services,ingress,hpa,cronjobs
scripts/load-test.sh   # espera a que el HPA pase de 2 réplicas
```

## Monitoreo

```bash
kubectl -n monitoring port-forward svc/monitoring-grafana 3001:80
kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090
```

- **Grafana**: <http://localhost:3001/d/costos>, usuario `admin`. La contraseña se genera al desplegar:
  `kubectl -n monitoring get secret grafana-admin -o jsonpath='{.data.admin-password}' | base64 -d`
- **Prometheus**: <http://localhost:9090/targets> y <http://localhost:9090/alerts>
- **Alertas**: API caída, errores 5xx sobre el 5 % y latencia p95 sobre 500 ms. Se ven en Prometheus y Alertmanager; no hay un canal de notificación externo configurado.
- **Logs**: `kubectl -n costos logs -l app=backend --prefix`

## Pipeline

El pipeline principal corre en [GitLab CI](https://gitlab.com/martin-garcia-group/proyecto-final-devops/-/pipelines) con cada push.

| Etapa | Qué hace |
|---|---|
| `test` | En paralelo: pruebas, lint y `npm audit` de las dos apps, validación de Terraform y SAST |
| `build` | Construye las imágenes y las publica con el SHA del commit; en `main`, también como `latest` |
| `deploy` | Terraform crea un clúster kind temporal; despliegue, smoke test, prueba del HPA, DAST y destrucción del clúster |

No hace falta crear secretos: el acceso al registro usa las credenciales temporales de cada job.

`.github/workflows/` contiene un pipeline equivalente para GitHub Actions, con CodeQL y GHCR. **No llegó a ejecutarse**, porque la cuenta de GitHub tiene un bloqueo de facturación. El código está en los dos servicios.

## Seguridad

- **SAST**: Semgrep detiene el pipeline ante hallazgos de severidad `ERROR`. El reporte completo queda en el artefacto `semgrep.json`.
- **DAST**: OWASP ZAP en modo baseline (pasivo) contra la aplicación desplegada. Falla con las reglas de `.zap/rules.tsv`; el resto queda en el reporte.
- **Dependencias**: `npm audit` en el pipeline. Dependabot está configurado para GitHub.
- **Contenedores**: sin root, sistema de archivos de solo lectura, sin capabilities y Pod Security `restricted`.

## FinOps

- **Autoescalado**: backend de 2 a 6 réplicas y frontend de 2 a 3, con objetivo de CPU del 50 %.
- **Apagado programado**: dos CronJobs llevan la aplicación a 0 a las 06:00 UTC y la encienden a las 11:00 UTC. Son 5 de 24 horas, un 21 % menos de tiempo encendido. En la nube, el ahorro solo se concreta si también se reducen los nodos.
- **Requests y limits** en todos los contenedores de la aplicación.
- **Clústeres temporales**: el pipeline destruye el suyo al terminar.
- **AWS**: nodos Spot, un solo NAT Gateway, etiquetas de costo y soporte estándar de EKS.

Probar el apagado sin esperar el horario:

```bash
kubectl -n costos create job --from=cronjob/apagar apagar-manual
kubectl -n costos create job --from=cronjob/encender encender-manual
```

## Limpieza

```bash
terraform -chdir=terraform/environments/local destroy
```

## Solución de problemas

| Síntoma | Causa y solución |
|---|---|
| `port is already allocated` | Otro programa usa el puerto 8080. Detener Docker Compose o aplicar con `-var http_port=8081` |
| La app no responde entre las 06:00 y las 11:00 UTC | Es el apagado programado. Ejecutar `encender-manual` |
| Pods en `Pending` u `OOMKilled` | Asignar más memoria a Docker, si el equipo la tiene |
| `etcdserver: request timed out`, `EOF` o reinicios en `kube-system` | Falta CPU. Cerrar otros programas y volver a ejecutar `deploy.sh` |
| El HPA muestra `<unknown>` | metrics-server tarda alrededor de un minuto en dar datos |

## Evidencias

El [informe](docs/informe.md) reúne capturas y salidas reales. Cada ejecución del pipeline guarda además las carpetas `evidence` y `zap` como artefactos.
