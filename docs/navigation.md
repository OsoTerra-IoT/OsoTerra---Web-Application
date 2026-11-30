# Mapa de navegación

Las rutas salen de `src/app/app.routes.ts` y de los archivos `*.routes.ts` de cada feature. Todas las pantallas se cargan de forma diferida (`loadComponent` o `loadChildren`).

## Guards

| Guard | Tipo | Qué hace |
|---|---|---|
| `guestGuard` | `canActivate` | Deja entrar a inicio de sesión y registro solo sin sesión; con sesión lleva a `/app/home`. |
| `authGuard` | `canActivate` | Sin sesión lleva a `/auth/login?returnUrl=...`. |
| `roleGuard` | `canActivateChild` | Revisa `data.roles` de la ruta hija; si el rol no coincide lleva a `/app/home`. |
| `advisorWorkspaceGuard` | `canMatch` | Elige el espacio del asesor para `/app` cuando el usuario tiene rol `Advisor`. |

Las dos áreas comparten la URL base `/app`. Angular prueba primero la ruta con `advisorWorkspaceGuard`: si el usuario es asesor carga `AdvisorLayout` y sus rutas; si no, carga `AppLayout` con las rutas del productor y del familiar.

```mermaid
flowchart TD
    root["/"] --> home["/app/home"]
    auth["/auth"] --> login["login<br/>guestGuard"]
    auth --> register["register<br/>guestGuard"]
    register --> registerRole["register/:role<br/>guestGuard"]
    auth --> recovery["recovery"]
    auth --> reset["reset/:token"]
    auth --> terms["terms"]
    app["/app<br/>authGuard + roleGuard"] --> match{"¿Rol Advisor?<br/>advisorWorkspaceGuard"}
    match -- "sí" --> advisorLayout["AdvisorLayout"]
    match -- "no" --> appLayout["AppLayout"]
    other["** (cualquier otra)"] --> home
```

## Inicio de sesión y registro (`/auth`)

| Ruta | Componente | Guard |
|---|---|---|
| `/auth/login` | `features/auth/login` | `guestGuard` |
| `/auth/register` | `features/auth/role-selection` | `guestGuard` |
| `/auth/register/:role` | `features/auth/registration` | `guestGuard` |
| `/auth/recovery` | `features/auth/password` | — |
| `/auth/reset/:token` | `features/auth/password` | — |
| `/auth/terms` | `features/auth/terms` | — |

## Productor y familiar (`AppLayout`)

```mermaid
flowchart LR
    appLayout["/app · AppLayout"] --> home["home<br/>Dashboard"]
    appLayout --> plots["plots<br/>PlotList"]
    plots --> plotNew["plots/new<br/>PlotForm · Farmer"]
    plots --> farmNew["plots/farms/new<br/>FarmForm · Farmer"]
    plots --> farmEdit["plots/farms/:id/edit<br/>FarmForm · Farmer"]
    plots --> plotEdit["plots/:id/edit<br/>PlotForm · Farmer"]
    plots --> plotDetail["plots/:id<br/>PlotDetail"]
    appLayout --> alerts["alerts<br/>AlertsCenter"]
    appLayout --> devices["devices<br/>Devices · Farmer"]
    appLayout --> myAdvisor["my-advisor<br/>Account · Farmer"]
    appLayout --> myFamily["my-family<br/>MyFamily · Farmer"]
    appLayout --> familyPlots["family-plots<br/>FamilyPlots"]
    familyPlots --> familyDetail["family-plots/:id<br/>FamilyPlotDetail"]
    appLayout --> subscription["subscription<br/>Account"]
    appLayout --> settings["settings<br/>Account"]
    appLayout --> advisorPaths["advisor/**<br/>redirige a /app/home"]
```

| Ruta | Componente | Roles (`data.roles`) |
|---|---|---|
| `/app/home` | `features/dashboard` | — |
| `/app/plots` | `features/plots/plot-list` | — |
| `/app/plots/new` | `features/plots/plot-form` | Farmer |
| `/app/plots/farms/new` | `features/plots/farm-form` | Farmer |
| `/app/plots/farms/:id/edit` | `features/plots/farm-form` | Farmer |
| `/app/plots/:id/edit` | `features/plots/plot-form` | Farmer |
| `/app/plots/:id` | `features/plots/plot-detail` | — |
| `/app/alerts` | `features/alerts/alerts-center` | — |
| `/app/devices` | `features/devices` | Farmer |
| `/app/my-advisor` | `features/account` (`page: 'advisor'`) | Farmer |
| `/app/my-family` | `features/family/my-family` | Farmer |
| `/app/family-plots` | `features/family/family-plots` | — |
| `/app/family-plots/:id` | `features/family/family-plot-detail` | — |
| `/app/subscription` | `features/account` (`page: 'subscription'`) | — |
| `/app/settings` | `features/account` (`page: 'settings'`) | — |
| `/app/advisor/**` | redirige a `/app/home` | — |

## Asesor (`AdvisorLayout`)

Las pantallas del asesor viven en `features/advisor/advisor-workspace.routes.ts` y `features/advisor/advisor.routes.ts`. No reutilizan los componentes de pantalla del productor.

```mermaid
flowchart LR
    advisorLayout["/app · AdvisorLayout"] --> aHome["home<br/>AdvisorHome"]
    advisorLayout --> aPlots["plots<br/>AdvisorPlots"]
    aPlots --> aPlotDetail["plots/:id<br/>AdvisorPlotDetail"]
    aPlots --> aBlocked["new, farms/new, farms/:id/edit, :id/edit<br/>redirigen a /app/home"]
    advisorLayout --> aAlerts["alerts<br/>AdvisorAlerts"]
    advisorLayout --> aAdvisor["advisor"]
    aAdvisor --> compare["compare<br/>Comparison"]
    aAdvisor --> reports["reports<br/>Reports"]
    aAdvisor --> clients["clients<br/>Clients"]
    aAdvisor --> calibration["calibration<br/>Calibration"]
    advisorLayout --> aFamily["family-plots<br/>FamilyPlots"]
    aFamily --> aFamilyDetail["family-plots/:id<br/>FamilyPlotDetail"]
    advisorLayout --> aSubscription["subscription<br/>AdvisorSubscription"]
    advisorLayout --> aSettings["settings<br/>AdvisorSettings"]
```

| Ruta | Componente | Acceso |
|---|---|---|
| `/app/home` | `features/advisor/home` | Asesor (`advisorWorkspaceGuard`) |
| `/app/plots` | `features/advisor/plots` | Asesor (`advisorWorkspaceGuard`) |
| `/app/plots/:id` | `features/advisor/plot-detail` | Asesor (`advisorWorkspaceGuard`) |
| `/app/plots/new`, `/app/plots/farms/new`, `/app/plots/farms/:id/edit`, `/app/plots/:id/edit` | redirigen a `/app/home` | Asesor (`advisorWorkspaceGuard`) |
| `/app/alerts` | `features/advisor/alerts` | Asesor (`advisorWorkspaceGuard`) |
| `/app/advisor/compare` | `features/advisor/comparison` | Asesor; además `data.roles: ['Advisor']` |
| `/app/advisor/reports` | `features/advisor/reports` | Asesor; además `data.roles: ['Advisor']` |
| `/app/advisor/clients` | `features/advisor/clients` | Asesor; además `data.roles: ['Advisor']` |
| `/app/advisor/calibration` | `features/advisor/calibration` | Asesor; además `data.roles: ['Advisor']` |
| `/app/family-plots` | `features/family/family-plots` | Asesor (`advisorWorkspaceGuard`) |
| `/app/family-plots/:id` | `features/family/family-plot-detail` | Asesor (`advisorWorkspaceGuard`) |
| `/app/subscription` | `features/advisor/subscription` | Asesor (`advisorWorkspaceGuard`) |
| `/app/settings` | `features/advisor/settings` | Asesor (`advisorWorkspaceGuard`) |
| `/app/**` | redirige a `/app/home` | Asesor (`advisorWorkspaceGuard`) |
