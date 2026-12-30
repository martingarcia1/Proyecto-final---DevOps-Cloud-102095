# Pipeline DevOps: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar una calculadora de costos cloud con pipeline completo de build a deploy, replicable en kind.

**Architecture:** Frontend React servido por nginx y API Express sin estado, detrás de un Ingress. Terraform crea el clúster kind; un script instala los complementos y la app, y lo usan tanto el desarrollador como GitHub Actions.

**Tech Stack:** React 19, Vite 8, Node 22, Express, Vitest, Docker, Terraform, kind, Helm, Traefik, kube-prometheus-stack, GitHub Actions, CodeQL, OWASP ZAP.

**Spec:** `docs/superpowers/specs/2026-12-30-pipeline-devops-design.md`

## Global Constraints

- Entrega: 2026-12-31, 23:59.
- Ningún secreto en el repositorio.
- README e informe declaran que el módulo AWS está validado y no desplegado.
- Las evidencias salen de ejecuciones reales.
- Contenedores sin root. Textos visibles y documentación en español.
- Clúster `costos`, namespace `costos`, URL local `http://localhost:8080`.
- Al implementar, consultar las versiones vigentes de charts, providers y actions, y fijarlas.

## Review Focus

1. Campos vacíos, texto o negativos: la API responde 400 con un mensaje claro (tarea 1).
2. JSON mal formado: 400 en JSON, sin stack trace (tarea 1).
3. API caída: el frontend muestra un error y conserva los datos (tarea 2).
4. Más de 24 horas por día: 400 (tarea 1).
5. Segunda ejecución del despliegue: termina bien, sin errores por recursos existentes (tarea 4).

---

### Task 1: API

**Files:** Create `Backend/package.json`, `Backend/src/estimate.js`, `Backend/src/app.js`, `Backend/src/server.js`, `Backend/Dockerfile`, `Backend/.dockerignore`; Test `Backend/test/api.test.js`

**Interfaces (Produces):**
- `estimate({ instances, vcpu, memoryGb, hoursPerDay, storageGb }) -> { compute, storage, total, alwaysOnTotal, savings }`
- `createApp() -> Express`
- `POST /api/estimate`, `GET /healthz`, `GET /readyz`, `GET /metrics`; puerto 3000
- Métrica `http_request_duration_seconds` con etiquetas `method`, `route`, `status`

Tarifas ficticias en USD: 0.04 por vCPU-hora, 0.005 por GB-hora de memoria, 0.10 por GB-mes de disco; mes de 30 días. `savings = alwaysOnTotal - total`.

- [ ] Escribir las pruebas (Vitest + Supertest):

```js
const valid = { instances: 2, vcpu: 2, memoryGb: 4, hoursPerDay: 12, storageGb: 50 }
// POST valid -> 200
expect(res.body).toEqual({ compute: 72, storage: 10, total: 82, alwaysOnTotal: 154, savings: 72 })
// 400 con { error: string }: instances -1, vcpu "abc", hoursPerDay 25, campo ausente, JSON '{mal'
// GET /healthz y /readyz -> 200; GET /metrics contiene http_request_duration_seconds
```

- [ ] Ejecutar `npm test` en `Backend`: falla.
- [ ] Implementar. `instances` es entero de 1 a 1000; `vcpu` y `memoryGb` mayores que 0 y hasta 1024; `hoursPerDay` de 0 a 24; `storageGb` de 0 a 100000.
- [ ] Ejecutar `npm test`: pasa.
- [ ] Dockerfile multi-stage, `node:22-alpine`, usuario `node`. Verificar con `docker build` y `/healthz`.
- [ ] Commit: `feat: agregar API de estimación de costos`

### Task 2: Frontend

**Files:** Modify `Frontend/src/App.jsx`, `App.css`, `index.css`, `index.html`, `vite.config.js`, `package.json`; Create `Frontend/src/api.js`, `Frontend/nginx.conf`, `Frontend/Dockerfile`, `Frontend/.dockerignore`, `docker-compose.yml`; Test `Frontend/src/App.test.jsx`

**Interfaces:** Consumes `POST /api/estimate`. Produces `requestEstimate(input) -> Promise<Estimate>` e imagen que escucha en 8080.

- [ ] Escribir las pruebas (Testing Library): con respuesta válida muestra `82.00` y el ahorro `72.00`; si falla la petición, muestra un `role="alert"` y conserva los valores.
- [ ] Ejecutar `npm test`: falla.
- [ ] Implementar el formulario con los cinco campos, el resultado y el aviso de que los precios son ficticios. Proxy de Vite `/api` a `localhost:3000`.
- [ ] Ejecutar `npm test`, `npm run lint` y `npm run build`: pasan.
- [ ] Dockerfile multi-stage sobre `nginxinc/nginx-unprivileged`, con cabeceras de seguridad y proxy `/api` a `backend:3000`. Verificar con `docker compose up --build` en `http://localhost:8080`.
- [ ] Commit: `feat: agregar calculadora y entorno Docker Compose`

### Task 3: Terraform

**Files:** Create `terraform/modules/kind-cluster/*`, `terraform/modules/aws-eks/*`, `terraform/environments/local/*`, `terraform/environments/aws/*`; Modify `.gitignore`

**Interfaces (Produces):** entorno `local` con variables `cluster_name` y `http_port`, y salida `kubeconfig_path`. El puerto 8080 del host llega al NodePort 30080.

- [ ] Módulo kind con provider `tehcyx/kind`: un control plane y un worker.
- [ ] Módulo AWS: VPC, subredes, clúster EKS y grupo de nodos Spot con autoescalado; variables, etiquetas de costo y backend S3 de ejemplo.
- [ ] Ignorar estado, `.terraform/` y kubeconfig; versionar `.terraform.lock.hcl`.
- [ ] Verificar: `terraform fmt -check -recursive`; `init -backend=false` y `validate` en ambos entornos; `apply` en `local`; `kubectl get nodes` muestra dos nodos `Ready`.
- [ ] Commit: `feat: definir infraestructura con Terraform`

### Task 4: Kubernetes, monitoreo y FinOps

**Files:** Create `k8s/app/{namespace,backend,frontend,ingress,hpa,finops,kustomization}.yaml`, `k8s/monitoring/{values,servicemonitor,alerts,dashboard,kustomization}.yaml`, `scripts/deploy.sh`, `scripts/smoke-test.sh`, `scripts/load-test.sh`

**Interfaces:** Consumes imágenes de las tareas 1 y 2 y el clúster de la 3. Produces `scripts/deploy.sh <imagen-backend> <imagen-frontend>` y `scripts/smoke-test.sh <url>`.

- [ ] Deployments de 2 réplicas, `maxUnavailable: 0`, probes, requests, limits y `securityContext` restrictivo; Services `backend:3000` y `frontend:8080`.
- [ ] Ingress de Traefik (NodePort 30080): `/api` al backend y `/` al frontend. `/metrics` no se expone.
- [ ] HPA de 2 a 6 réplicas con CPU al 50 %.
- [ ] CronJobs con RBAC mínimo: escalar a 0 a las 06:00 UTC y a 2 a las 11:00 UTC.
- [ ] Monitoreo: ServiceMonitor; alertas de API caída, errores 5xx sobre 5 % y latencia p95 sobre 500 ms; dashboard de tráfico, errores, latencia, CPU y réplicas. Contraseña de Grafana generada, nunca versionada.
- [ ] `deploy.sh`: `kind load`, `helm upgrade --install` de Traefik, metrics-server y kube-prometheus-stack, `kubectl apply -k` y espera del rollout.
- [ ] Verificar: ejecutar `deploy.sh` dos veces, ambas con código 0; pasa el smoke test (total 82); el target de Prometheus está `UP`; el HPA sube con la carga; los jobs manuales de apagado y encendido funcionan.
- [ ] Commit: `feat: desplegar en Kubernetes con autoescalado y monitoreo`

### Task 5: GitHub Actions

**Files:** Create `.github/workflows/ci-cd.yml`, `.github/workflows/codeql.yml`, `.github/dependabot.yml`, `.zap/rules.tsv`

**Interfaces:** Consumes los scripts de la tarea 4. Produces `ghcr.io/<owner>/costos-backend` y `costos-frontend`, etiquetadas con el SHA.

- [ ] Jobs paralelos: pruebas de backend, pruebas de frontend, validación de Terraform. CodeQL corre como workflow reutilizable y también bloquea el despliegue.
- [ ] Construcción de imágenes con caché; push a GHCR solo desde `main`, con `GITHUB_TOKEN` y permisos mínimos por job.
- [ ] Despliegue: `terraform apply` del entorno `local`, `deploy.sh`, smoke test, ZAP baseline contra `http://localhost:8080`, artefactos con reporte y logs, y `terraform destroy` con `if: always()`.
- [ ] Verificar: pipeline verde en un pull request y después en `main`; las imágenes aparecen en GHCR.
- [ ] Commit: `ci: automatizar build, seguridad y despliegue`

### Task 6: Documentación y entrega

**Files:** Create `README.md`, `docs/informe.md`, `docs/evidencias/`

- [ ] README: descripción, diagrama Mermaid, requisitos, ejecución local y en kind, validación, monitoreo, seguridad, FinOps, limpieza y solución de problemas.
- [ ] Evidencias: salida real de comandos y capturas del pipeline, la app, Grafana, Prometheus, el HPA y ZAP.
- [ ] Informe con cada punto de la consigna enlazado a su archivo y su evidencia, y límites declarados.
- [ ] Verificar: seguir el README desde un clon limpio.
- [ ] Exportar `PF+APELLIDO.pdf`; el usuario lo sube a Drive y comprueba el acceso desde una ventana privada.
- [ ] Commit: `docs: agregar README, informe y evidencias`
