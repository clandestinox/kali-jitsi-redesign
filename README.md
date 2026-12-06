# Jitsi Redesign

> Respaldo técnico del proyecto, generado el 2026-12-06.

Rediseño de la interfaz de Jitsi Meet sobre la imagen stable-10888: temas, layout, escalado y componentes personalizados, junto con el planificador de reuniones.

![Stack](https://img.shields.io/badge/stack-fastapi%20%7C%20uvicorn%20%7C%20pydantic%20%7C%20email-validator%20%7C%20python-multipart-blue)

## Contenido

- [Arquitectura](#arquitectura)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Requisitos](#requisitos)
- [Despliegue](#despliegue)
- [Variables de entorno](#variables-de-entorno)
- [Operación](#operación)
- [Seguridad y datos excluidos](#seguridad-y-datos-excluidos)

## Arquitectura

| Servicio | Imagen / Build | Puertos | Depende de |
|---|---|---|---|
| `teams-jitsi-web` | `jitsi/web:stable-10888` | 8083:80, 8444:443 | teams-prosody, scheduler |
| `scheduler` | `build: ./scheduler` | — | — |
| `teams-prosody` | `jitsi/prosody:stable-10888` | 5223:5222 | — |
| `teams-jicofo` | `jitsi/jicofo:stable-10888` | — | teams-prosody |
| `teams-jvb` | `jitsi/jvb:stable-10888` | 10001:10001/udp, 4444:4444 | teams-prosody |

**Características principales**

- Interfaz Jitsi personalizada
- Temas y recursos gráficos propios
- Scheduler de reuniones
- Configuración de Prosody/Jicofo/JVB

## Estructura del proyecto

```text
├── jitsi/  (1 archivos)
├── prosody/  (0 archivos)
├── scheduler/  (3 archivos)
├── scheduler-data/  (0 archivos)
├── xscale/  (1 archivos)
├── README.md
├── black-in-back.mp3
├── body.html
├── custom-config.js
├── custom-interface_config.js
├── docker-compose.yml
├── hero-cloud.png
├── hero-marketplace.png
├── hero-security.png
├── plugin.head.html
├── title.html
├── xscale-cleanup.conf
├── xscale-favicon.svg
├── xscale-home.css
├── xscale-home.js
├── xscale-mark.svg
├── xscale-watermark.svg
```

## Requisitos

- Docker Engine 24 o superior
- Docker Compose v2 (`docker compose`)
- Acceso a las imágenes y registros utilizados por los servicios

## Despliegue

```bash
# 1. Preparar variables de entorno
# revisar y crear .env si el compose lo requiere

# 2. Levantar el stack
docker compose up -d

# 3. Verificar estado y logs
docker compose ps
docker compose logs -f --tail=100
```

## Variables de entorno

El proyecto no incluye un archivo `.env.example`. Revisar el compose para detectar variables requeridas.

## Operación

```bash
docker compose restart <servicio>   # reiniciar un servicio
docker compose pull && docker compose up -d   # actualizar imágenes
docker compose down                # detener el stack (conserva volúmenes)
```

## Seguridad y datos excluidos

Este repositorio fue preparado como respaldo de código y configuración. Se excluyeron deliberadamente:

- Bases de datos, dumps SQL, archivos SQLite y volúmenes de datos (`volumes/`, `db_data/`, `pgdata/`, etc.).
- Archivos `.env` reales, certificados, claves privadas y material criptográfico.
- Credenciales y secretos embebidos en archivos de configuración; los valores fueron reemplazados por `CHANGE_ME`.
- Directorios de runtime (`data/`, `uploads/`, `logs/`, `storage/`, `node_modules/`, artefactos de build).

Antes de desplegar, completar las variables en `.env` con las credenciales del entorno y rotar cualquier secreto que haya estado expuesto.

## Origen

- **Host:** `10.250.10.21`
- **Ruta original:** `/home/djeldres/ia/jitsi-redesign`
- **Fecha de respaldo:** 2026-12-06

---
_Respaldo técnico de proyecto interno. Todos los derechos reservados._
