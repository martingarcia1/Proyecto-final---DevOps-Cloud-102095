# Diseño: pipeline DevOps para una calculadora de costos cloud

Estado: aprobado el 2026-12-30. Entrega: 2026-12-31, 23:59.

## Objetivo

Cumplir `Consigna.md` con un repositorio funcional que otra persona pueda replicar sin ayuda, y un informe `PF+APELLIDO.pdf`.

## Enfoques considerados

- **A. kind + módulo AWS sin aplicar (elegido):** gratis, replicable y con despliegue real. AWS queda validado, no desplegado.
- **B. AWS EKS real:** más fiel a un entorno cloud, pero tiene costo y arriesga el plazo.
- **C. Solo kind:** más simple, pero más débil en redes, instancias y FinOps.

El curso acepta un clúster local con kind (confirmado por el usuario).

## Diseño

- **Aplicación:** calculadora de costos cloud. Frontend en React + Vite (ya existe la plantilla) y API sin estado en Node.js + Express. Sin base de datos, para poder escalar a varias réplicas. Precios de referencia fijos, identificados como estimaciones.
- **API:** cálculo de costos, health checks y métricas para Prometheus.
- **Docker:** dos imágenes multi-stage sin root, publicadas en GitHub Container Registry.
- **Terraform:** un módulo crea el clúster kind; otro define red y EKS en AWS y solo se valida.
- **Kubernetes:** Deployments con rolling update, Services, Ingress y HPA.
- **Pipeline (GitHub Actions):** pruebas y CodeQL (SAST) en paralelo, imágenes, clúster temporal con Terraform, despliegue, smoke test, OWASP ZAP (DAST) y destrucción del clúster.
- **Monitoreo:** Prometheus con reglas de alerta y dashboard de Grafana.
- **FinOps:** requests y limits, autoescalado, apagado programado y estimación de costos.
- **Documentación:** README, evidencias reales e informe exportable a PDF.

## Fuera de alcance

- Aplicar recursos en una nube real.
- Base de datos, usuarios y autenticación.

## Restricciones

- Ningún secreto en el repositorio.
- El README y el informe deben decir que el módulo AWS está validado y no desplegado.
- Las evidencias deben salir de ejecuciones reales.

## A criterio de quien implementa

Versiones concretas, estructura interna de carpetas, umbrales de alertas y estilo visual.
