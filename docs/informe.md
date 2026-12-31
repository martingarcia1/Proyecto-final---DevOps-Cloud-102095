# Proyecto final: pipeline DevOps completo

**Autor:** Sergio Martín García  
**Curso:** DevOps Cloud (102095)  
**Fecha:** 31 de diciembre de 2026

- **Repositorio y pipeline:** <https://gitlab.com/martin-garcia-group/proyecto-final-devops>
- **Copia en GitHub:** <https://github.com/martingarcia1/Proyecto-final---DevOps-Cloud-102095>
- **Ejecución documentada:** <https://gitlab.com/martin-garcia-group/proyecto-final-devops/-/pipelines/3266527645>

## 1. Resumen

El proyecto automatiza el camino de una aplicación web desde el código hasta Kubernetes. Cada push ejecuta pruebas y análisis de seguridad, publica las imágenes, crea un clúster con Terraform, despliega, prueba el resultado y destruye el clúster.

La aplicación es una calculadora de costos cloud: estima el gasto mensual de un grupo de servidores y el ahorro de apagarlos cuando no se usan. Las tarifas son ficticias.

| Requisito | Implementación | Resultado comprobado |
|---|---|---|
| Docker | Dos imágenes multi-stage | Construidas y publicadas por el pipeline |
| Terraform | Módulos `kind-cluster` y `aws-eks` | kind aplicado; AWS validado, no desplegado |
| CI/CD | GitLab CI, 3 etapas | 8 jobs correctos |
| Kubernetes | Deployments, Services, Ingress y HPA | 2 a 6 réplicas bajo carga |
| Monitoreo | Prometheus, Grafana y 3 alertas | Métricas y dashboard con datos |
| Seguridad | Semgrep (SAST) y OWASP ZAP (DAST) | 0 hallazgos; 0 fallos y 3 avisos |
| FinOps | HPA, apagado programado y clústeres temporales | Apagado y encendido probados |

![Calculadora de costos en funcionamiento](evidencias/app.png)

## 2. Aplicación y Docker

- **Frontend:** React y Vite, servido por nginx.
- **API:** Node.js y Express. No guarda estado, por lo que puede tener varias réplicas. Expone `/healthz`, `/readyz` y `/metrics`.
- **Pruebas:** 14 en la API y 5 en el frontend.

Los Dockerfiles separan la construcción de la ejecución. La imagen final del frontend solo contiene nginx y los archivos generados; la de la API, solo dependencias de producción. Ambas corren sin root.

Archivos: `Backend/Dockerfile`, `Frontend/Dockerfile`, `docker-compose.yml`.

## 3. Infraestructura como código

| Entorno | Qué define | Estado |
|---|---|---|
| `environments/local` | Clúster kind, con cantidad de workers y puerto configurables | Aplicado en el equipo y en cada pipeline |
| `environments/aws` | VPC, subredes públicas y privadas, NAT, EKS y nodos Spot | **Validado, no desplegado** |

Se eligió kind porque el curso acepta un clúster local, no genera costos y cualquiera puede replicarlo. El módulo de AWS muestra cómo se llevaría a la nube, e incluye estado remoto en S3 con bloqueo. No se aplicó, así que no hay evidencia de su funcionamiento en AWS.

## 4. Pipeline CI/CD

| Etapa | Jobs | Duración |
|---|---|---|
| `test` | Pruebas de API y frontend, Terraform (local y AWS) y SAST, en paralelo | Hasta 36 s por job |
| `build` | Imágenes de API y frontend, en paralelo | 51 s y 58 s |
| `deploy` | Clúster, despliegue, smoke test, HPA, DAST y destrucción | 6 min 17 s |

Cada etapa empieza solo si la anterior termina bien. Las imágenes se identifican con el SHA del commit, y el acceso al registro usa credenciales temporales: no hay secretos en el repositorio.

![Pipeline en GitLab](evidencias/pipeline/pipeline.png)

Smoke test sobre la aplicación desplegada en el pipeline:

```text
OK: frontend
OK: cálculo de la API
OK: validación de datos
OK: métricas no expuestas
```

Archivos: `.gitlab-ci.yml`, `ci/Dockerfile`, `scripts/ci-deploy.sh`.

## 5. Kubernetes

- **Deployments** con rolling update sin réplicas fuera de servicio, probes, requests y limits.
- **Services** internos e **Ingress** de Traefik: `/api` va a la API y el resto al frontend.
- **HPA** con objetivo de CPU del 50 %: API de 2 a 6 réplicas y frontend de 2 a 3.
- **Seguridad:** Pod Security `restricted`, sistema de archivos de solo lectura y sin capabilities.

Autoescalado durante la prueba de carga del pipeline:

```text
backend   Deployment/backend   cpu: 316%/50%   2     6     2     57s
backend   Deployment/backend   cpu: 243%/50%   2     6     6     67s
OK: el HPA escaló a 6 réplicas
```

Archivos: `k8s/app/`, `scripts/deploy.sh`, `scripts/load-test.sh`.

## 6. Monitoreo

Prometheus lee las métricas de cada réplica de la API. El dashboard muestra tráfico, errores, latencia, réplicas, CPU y memoria. En el gráfico de réplicas se ven el apagado a 0, el encendido y el autoescalado.

![Dashboard de Grafana](evidencias/grafana.png)

![Targets de Prometheus](evidencias/prometheus-targets.png)

| Alerta | Condición |
|---|---|
| `ApiCaida` | Sin réplicas disponibles durante 1 minuto, salvo apagado programado |
| `ApiErrores5xx` | Más del 5 % de errores 5xx durante 5 minutos |
| `ApiLatenciaAlta` | Latencia p95 superior a 500 ms durante 5 minutos |

![Alertas de Prometheus](evidencias/prometheus-alertas.png)

Las reglas están cargadas y se evalúan, pero no se forzó su activación ni se configuró un canal de notificación.

## 7. DevSecOps

- **SAST (Semgrep):** 47 archivos analizados y 0 hallazgos. Los de severidad `ERROR` detienen el pipeline.
- **DAST (OWASP ZAP):** 65 controles aprobados, 0 fallos y 3 avisos.
- **Dependencias:** `npm audit` detiene el pipeline ante vulnerabilidades altas o críticas en producción.

| Aviso de ZAP | Evaluación |
|---|---|
| Contenido almacenable en caché | Esperado: son archivos públicos |
| Aplicación web moderna | Informativo |
| Falta `Cross-Origin-Embedder-Policy` | Bajo impacto: la app no usa funciones que lo requieran |

ZAP se ejecuta en modo baseline, que es pasivo: no intenta ataques.

## 8. FinOps

- **Apagado programado:** la app baja a 0 réplicas de 06:00 a 11:00 UTC. Son 5 de 24 horas, un 21 % menos de tiempo encendida.
- **Autoescalado:** las réplicas adicionales solo existen mientras hay carga.
- **Clústeres temporales:** el pipeline destruye el suyo al terminar.
- **Diseño para AWS:** nodos Spot, un solo NAT Gateway, etiquetas de costo y soporte estándar de EKS.

Los dos CronJobs se probaron ejecutándolos a mano:

```text
Después de apagar:    backend 0    frontend 0
Después de encender:  backend 2    frontend 2
```

En la nube, el ahorro solo se concreta si también se reducen los nodos.

## 9. Problemas y soluciones

| Problema | Solución |
|---|---|
| El equipo local (8 GB de RAM) se saturaba y Kubernetes se reiniciaba | Un solo nodo, instalación en serie, menos métricas y sin elección de líder |
| GitHub Actions no ejecutó jobs por un bloqueo de facturación de la cuenta | Migración a GitLab CI, con los mismos scripts de despliegue |
| GitLab rechazó la configuración por un job llamado `image`, palabra reservada | Se renombró a `build` |

El workflow de GitHub Actions sigue en el repositorio, pero nunca llegó a ejecutarse.

## 10. Cómo replicarlo

Requisitos: Docker, Node.js 22, Terraform, kind, Helm, kubectl y Bash.

```bash
git clone https://gitlab.com/martin-garcia-group/proyecto-final-devops.git
cd proyecto-final-devops
docker compose build
terraform -chdir=terraform/environments/local init
terraform -chdir=terraform/environments/local apply
scripts/deploy.sh costos-backend:dev costos-frontend:dev
scripts/smoke-test.sh
```

El README detalla el monitoreo, la limpieza y la solución de problemas.

## 11. Límites y mejoras

- Desplegar el módulo de AWS y medir costos reales.
- Agregar HTTPS, hoy ausente porque el entorno es local.
- Enviar las alertas a un canal, como correo o Slack.
- Centralizar los logs; hoy se consultan con `kubectl logs` y como artefactos.
- Sumar un análisis DAST activo de la API.

## 12. Evidencias

Las salidas completas están en `docs/evidencias/`; las del pipeline, incluido el reporte de ZAP, en `docs/evidencias/pipeline/`.
