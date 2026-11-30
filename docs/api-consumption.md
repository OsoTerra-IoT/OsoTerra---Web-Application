# Endpoints que consume la Web Application

Todas las rutas son relativas a la URL base del API (`API_CONFIG.baseUrl`, que incluye `/api/v1`; ver [architecture.md](architecture.md#configuraciones-de-api)). Cada petición al Backend lleva `Authorization: Bearer <token>` cuando hay sesión (`auth-token.interceptor.ts`). La tabla se armó leyendo los clientes de `src/app/core/api/` y los servicios que los llaman.

```mermaid
flowchart LR
    subgraph features["Features"]
        F1["auth, account"]
        F2["dashboard, plots, devices, alerts"]
        F3["family"]
        F4["advisor"]
        F5["subscription-panel"]
        F6["plot-history"]
    end
    subgraph services["core/data y core/auth"]
        AS["AuthService"]
        ALS["AdvisoryLinkService"]
        MS["MonitoringService"]
        FS["FamilyService"]
        SS["SubscriptionService"]
    end
    subgraph clients["core/api"]
        IAM["IamApi"]
        FM["FarmManagementApi"]
        SM["SoilMonitoringApi"]
        SA["SalinityAlertingApi"]
        AR["AnalyticsReportingApi"]
        SB["SubscriptionBillingApi"]
        FA["FamilyApi"]
        WA["WeatherApi"]
    end
    F1 --> AS
    F1 --> ALS
    F2 --> MS
    F3 --> FS
    F4 --> MS
    F4 --> ALS
    F4 --> AR
    F5 --> SS
    AS --> IAM
    ALS --> IAM
    MS --> FM
    MS --> SM
    MS --> SA
    FS --> FA
    FS --> FM
    FS --> SM
    FS --> SA
    SS --> SB
    F6 --> WA
```

## Identity and Access Management · `IamApi`

| Método del cliente | HTTP | Ruta | Lo usa |
|---|---|---|---|
| `signUp` | POST | `/auth/signup` | `AuthService` (registro) |
| `signIn` | POST | `/auth/signin` | `AuthService` (inicio de sesión) |
| `requestPasswordReset` | POST | `/auth/password-reset-requests` | `AuthService` (recuperación) |
| `resetPassword` | POST | `/auth/password-resets` | `AuthService` (restablecimiento) |
| `currentUser` | GET | `/users/me` | `AuthService` |
| `linkedAccounts` | GET | `/users/me/linked-accounts` | `AuthService` |
| `requestAdvisoryLink` | POST | `/advisory-links` | `AdvisoryLinkService` |
| `myAdvisoryLinks` | GET | `/advisory-links/mine` | `AdvisoryLinkService` |
| `acceptAdvisoryLink` | POST | `/advisory-links/{id}/acceptance` | `AdvisoryLinkService` |
| `revokeAdvisoryLink` | POST | `/advisory-links/{id}/revocation` | `AdvisoryLinkService` |

## Invitaciones familiares · `FamilyApi`

| Método del cliente | HTTP | Ruta | Lo usa |
|---|---|---|---|
| `invite` | POST | `/family-invitations` | `FamilyService` |
| `invitations` | GET | `/family-invitations` | `FamilyService` |
| `accept` | POST | `/family-invitations/{id}/acceptance` | `FamilyService` |
| `revoke` | DELETE | `/family-invitations/{id}` | `FamilyService` |
| `sharedPlots` | GET | `/shared-plots` | `FamilyService` |

## Farm Management · `FarmManagementApi`

| Método del cliente | HTTP | Ruta | Lo usa |
|---|---|---|---|
| `crops` | GET | `/crops` | `MonitoringService` |
| `myFarms` | GET | `/farms/mine` | `MonitoringService` |
| `farmsOf` | GET | `/farms?ownerId={ownerId}` | `MonitoringService` |
| `registerFarm` | POST | `/farms` | `MonitoringService` |
| `updateFarm` | PUT | `/farms/{id}` | `MonitoringService` |
| `plotsOf` | GET | `/plots?farmId={farmId}` | `MonitoringService` |
| `plot` | GET | `/plots/{id}` | `MonitoringService` |
| `registerPlot` | POST | `/plots` | `MonitoringService` |
| `updatePlot` | PUT | `/plots/{id}` | `MonitoringService` |
| `assignCrop` | POST | `/plots/{plotId}/crop` | `MonitoringService` |
| `devicesOf` | GET | `/devices?plotId={plotId}` | `MonitoringService`, `FamilyService` |
| `registerDevice` | POST | `/devices` | `MonitoringService` |
| `attachDevice` | POST | `/devices/{deviceId}/attachment` | `MonitoringService` |

## Soil Monitoring · `SoilMonitoringApi`

| Método del cliente | HTTP | Ruta | Lo usa |
|---|---|---|---|
| `readingsOf` | GET | `/soil-readings?plotId={plotId}` | `MonitoringService`, `FamilyService` |
| `calibrationsOf` | GET | `/calibration-records?deviceId={deviceId}` | `MonitoringService` |
| `registerCalibration` | POST | `/calibration-records` | `MonitoringService` |

## Salinity Alerting · `SalinityAlertingApi`

| Método del cliente | HTTP | Ruta | Lo usa |
|---|---|---|---|
| `alertsOf` | GET | `/salinity-alerts?plotId={plotId}` | `MonitoringService` |
| `acknowledge` | POST | `/salinity-alerts/{alertId}/acknowledgement` | `MonitoringService` |
| `correctiveActionsOf` | GET | `/salinity-alerts/{alertId}/corrective-actions` | `MonitoringService`, `FamilyService` |
| `registerCorrectiveAction` | POST | `/salinity-alerts/{alertId}/corrective-actions` | `MonitoringService` |
| `myNotificationPreference` | GET | `/notification-preferences/mine` | Ninguna pantalla lo llama todavía |

## Analytics and Reporting · `AnalyticsReportingApi`

| Método del cliente | HTTP | Ruta | Lo usa |
|---|---|---|---|
| `generateReport` | POST | `/plot-reports` | `features/advisor/reports` |
| `reportsOf` | GET | `/plot-reports?plotId={plotId}` | `features/advisor/reports` |
| `exportReport` | GET | `/plot-reports/{reportId}/export` (PDF como `blob`) | `features/advisor/reports` |
| `comparePlots` | GET | `/plot-comparisons?plotIds=...&periodStart=...&periodEnd=...` (de 2 a 4 parcelas) | `features/advisor/comparison` |

## Subscription and Billing · `SubscriptionBillingApi`

| Método del cliente | HTTP | Ruta | Lo usa |
|---|---|---|---|
| `plans` | GET | `/subscription-plans` | `SubscriptionService` |
| `mySubscriptions` | GET | `/subscriptions/mine` | `SubscriptionService` |
| `subscribe` | POST | `/subscriptions` | `SubscriptionService` |
| `cancel` | POST | `/subscriptions/{subscriptionId}/cancellation` | `SubscriptionService` |

## Servicio externo · `WeatherApi` (Open-Meteo)

No pasa por el Backend ni lleva token. Lo usa `shared/components/plot-history.ts`, en el detalle de parcela del asesor y del familiar, para superponer la lluvia diaria en la serie histórica (US42).

| Método del cliente | HTTP | URL | Parámetros |
|---|---|---|---|
| `dailyPrecipitation` | GET | `https://archive-api.open-meteo.com/v1/archive` | `latitude`, `longitude`, `daily=precipitation_sum`, `timezone`, `start_date`, `end_date` |
| `dailyPrecipitation` | GET | `https://api.open-meteo.com/v1/forecast` | `latitude`, `longitude`, `daily=precipitation_sum`, `past_days`, `forecast_days=1` (días recientes que el archivo aún no tiene) |

## API falsa

Con la configuración `fake-api`, o en una pestaña con el modo de demo activo (`?demo=1`), `core/api/fake/fake-api.interceptor.ts` responde en el navegador las mismas rutas con los datos de `fake-database.ts`, sin llamar al Backend.
