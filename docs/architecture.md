# Arquitectura de la Web Application

La Web Application es la aplicación de una sola página (SPA) de OsoSense para el productor agropecuario, el asesor técnico y el familiar invitado. Corre en el navegador, consume el RESTful API del Backend y no se comunica directamente con el Edge Service ni con el dispositivo IoT: las lecturas llegan al Backend desde el Edge Service y la Web las consulta a través del API.

Fuente de los diagramas C4: Capítulo IV del informe (https://github.com/OsoTerra-IoT/OsoTerra---Project-Report/blob/develop/chapters/chapter4.md).

## Lugar en el modelo C4

```mermaid
flowchart LR
    farmer(["Productor agropecuario"])
    advisor(["Asesor técnico"])
    family(["Familiar invitado"])
    web["Web Application<br/>Angular 22 · SPA"]
    api["Backend RESTful API<br/>/api/v1"]
    edge["Edge Service<br/>gateway en campo"]
    device["Dispositivo IoT<br/>ESP32 y sensores"]
    meteo["Open-Meteo<br/>servicio externo"]

    farmer --> web
    advisor --> web
    family --> web
    web -- "HTTPS · JSON · token Bearer" --> api
    web -- "precipitación diaria" --> meteo
    device -- "lecturas" --> edge
    edge -- "lecturas sincronizadas" --> api
```

<div align="center">
<img src="images/system-context-diagram.png" alt="Diagrama de contexto de OsoSense" width="800"/>
<p><em>Diagrama de contexto de OsoSense (informe, sección 4.1.3.2).</em></p>
</div>

<div align="center">
<img src="images/container-diagram.png" alt="Diagrama de contenedores de OsoSense" width="800"/>
<p><em>Diagrama de contenedores de OsoSense (informe, sección 4.1.3.3).</em></p>
</div>

## Configuraciones de API

El cliente HTTP toma la URL base de `src/environments/` a través de `API_CONFIG` (`src/app/core/api/api-config.ts`).

| Configuración | URL base | Uso |
|---|---|---|
| Por defecto (`npm start`, GitHub Pages) | `https://ososense-backend.onrender.com/api/v1` | Backend desplegado en Render |
| `fake-api` | `http://localhost:8080/api/v1`, atendida en el navegador | API falsa con datos de demo (`core/api/fake/`) |
| `local-api` | `http://localhost:8080/api/v1` | Backend local |

Dos interceptores acompañan cada petición: `auth-token.interceptor.ts` agrega el token de la sesión y `session-expiry.interceptor.ts` cierra la sesión cuando el Backend responde `401`.

## Estructura del proyecto

```mermaid
flowchart TB
    subgraph app["src/app"]
        direction TB
        subgraph core["core"]
            api_["api<br/>clientes HTTP por bounded context"]
            auth_["auth<br/>AuthService y guards"]
            data_["data<br/>servicios con señales"]
            layout_["layout<br/>AppLayout y AdvisorLayout"]
            i18n_["i18n<br/>LocaleService"]
            demo_["demo<br/>escenarios de demo"]
            webmcp_["webmcp<br/>herramientas de parcelas"]
            models_["models"]
        end
        subgraph features["features"]
            f1["auth"]
            f2["dashboard"]
            f3["plots"]
            f4["alerts"]
            f5["devices"]
            f6["account"]
            f7["family"]
            f8["advisor"]
        end
        subgraph shared["shared"]
            s1["components"]
            s2["directives"]
        end
    end
    features --> data_
    features --> shared
    data_ --> api_
    auth_ --> api_
```

| Carpeta | Contenido |
|---|---|
| `core/api` | Un cliente por bounded context del Backend (`iam.api.ts`, `farm-management.api.ts`, `soil-monitoring.api.ts`, `salinity-alerting.api.ts`, `analytics-reporting.api.ts`, `subscription-billing.api.ts`, `family.api.ts`), el cliente de Open-Meteo (`weather.api.ts`), los tipos del API, los mapeadores y la API falsa (`fake/`). |
| `core/auth` | `AuthService` y los guards `authGuard`, `guestGuard`, `roleGuard` y `advisorWorkspaceGuard`. |
| `core/data` | Servicios con señales que reúnen los datos de las pantallas: `MonitoringService`, `AdvisoryLinkService`, `SubscriptionService`, `FamilyService`, la tendencia de salinidad (`salinity-trend.ts`) y la contingencia del dispositivo (`contingency.ts`). |
| `core/layout` | `AppLayout` con su barra lateral (productor y familiar) y `AdvisorLayout` con la barra lateral del asesor. |
| `core/i18n` | `LocaleService`: idioma (español e inglés), fechas y números. |
| `core/demo` | Modo de demo con escenarios numerados (`?demo=1`). |
| `core/webmcp` | Herramientas de parcelas que la página registra en `document.modelContext` cuando el navegador lo ofrece. |
| `features` | Pantallas por área (ver la tabla siguiente). |
| `shared` | Componentes reutilizables (niveles de salinidad, gráficos de tendencia, historia de la parcela, guía de la alerta, panel de suscripción, diálogos) y directivas. |

## Features y bounded contexts

| Feature | Pantallas | Bounded context del Backend |
|---|---|---|
| `features/auth` | Inicio de sesión, elección de rol, registro, recuperación de contraseña, términos | Identity and Access Management |
| `features/account` | Mi asesor, suscripción y configuración del productor | Identity and Access Management · Subscription and Billing |
| `features/family` | Mi familia y parcelas de la familia en solo lectura | Identity and Access Management (invitaciones familiares) · Farm Management |
| `features/dashboard` | Inicio del productor | Farm Management · Soil Monitoring · Salinity Alerting |
| `features/plots` | Lista, formulario y detalle de parcela, formulario de finca, activación del sensor | Farm Management · Soil Monitoring |
| `features/devices` | Dispositivos del productor | Farm Management |
| `features/alerts` | Centro de alertas y diálogo de acción correctiva | Salinity Alerting |
| `features/advisor` | Inicio, parcelas supervisadas, detalle, alertas, clientes, comparación, reportes, calibración, suscripción y configuración del asesor | Identity and Access Management · Soil Monitoring · Salinity Alerting · Analytics and Reporting · Subscription and Billing |

El detalle de rutas está en [navigation.md](navigation.md) y el de endpoints en [api-consumption.md](api-consumption.md).
