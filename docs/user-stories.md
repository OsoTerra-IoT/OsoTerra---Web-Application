# User Stories de la Web Application

Esta página reúne las User Stories de OsoSense que atiende la Web Application. El texto de cada historia (título, descripción y criterios de aceptación en Gherkin) se copia del Capítulo III del informe del proyecto. El estado y la ubicación se comprobaron en el código de la rama `develop`.

Quedan fuera las historias del Landing Page (US01–US08), la notificación móvil (US32, solo Mobile App) y las Technical Stories (TS01–TS10), que corresponden al RESTful API, al Edge Service y a la aplicación embebida.

Fuente: https://github.com/OsoTerra-IoT/OsoTerra---Project-Report/blob/develop/chapters/chapter3.md

## Resumen

| Estado | Cantidad |
|---|---|
| Implementada | 29 |
| Parcial | 6 |
| No implementada | 1 |
| **Total** | **36** |

| ID | Título | Épica | Estado |
|---|---|---|---|
| [US09](#us09) | Registrar cuenta de productor | EP02 | Implementada |
| [US10](#us10) | Registrar cuenta de asesor | EP02 | Implementada |
| [US11](#us11) | Iniciar sesión | EP02 | Implementada |
| [US12](#us12) | Recuperar contraseña | EP02 | Implementada |
| [US13](#us13) | Vincular asesor con productor | EP02 | Implementada |
| [US14](#us14) | Invitar familiar a parcela | EP02 | Implementada |
| [US15](#us15) | Activar plan de suscripción | EP03 | Implementada |
| [US16](#us16) | Consultar estado de suscripción | EP03 | Implementada |
| [US17](#us17) | Controlar límite de parcelas | EP03 | Implementada |
| [US18](#us18) | Cancelar suscripción | EP03 | Implementada |
| [US19](#us19) | Registrar finca | EP04 | Implementada |
| [US20](#us20) | Registrar parcela | EP04 | Implementada |
| [US21](#us21) | Asignar cultivo a parcela | EP04 | Implementada |
| [US22](#us22) | Consultar catálogo de cultivos | EP04 | Parcial |
| [US23](#us23) | Editar o dar de baja parcela | EP04 | Parcial |
| [US24](#us24) | Vincular dispositivo a parcela | EP05 | Implementada |
| [US25](#us25) | Monitorear estado del dispositivo | EP05 | Parcial |
| [US26](#us26) | Calibrar dispositivo | EP05 | Implementada |
| [US27](#us27) | Consultar estado de parcela | EP06 | Implementada |
| [US28](#us28) | Consultar histórico de lecturas | EP06 | Parcial |
| [US29](#us29) | Visualizar tendencia de salinidad | EP06 | Implementada |
| [US30](#us30) | Registrar resultado de laboratorio | EP06 | Parcial |
| [US31](#us31) | Generar alerta por umbral | EP07 | Implementada |
| [US33](#us33) | Consultar acción recomendada | EP07 | Implementada |
| [US34](#us34) | Compartir alerta por WhatsApp | EP07 | Implementada |
| [US35](#us35) | Consultar centro de notificaciones | EP07 | Implementada |
| [US36](#us36) | Reconocer alerta | EP07 | Parcial |
| [US37](#us37) | Registrar acción correctiva | EP07 | Implementada |
| [US38](#us38) | Configurar preferencias de notificación | EP07 | No implementada |
| [US39](#us39) | Ver tablero del productor | EP08 | Implementada |
| [US40](#us40) | Generar reporte de parcela | EP08 | Implementada |
| [US41](#us41) | Exportar reporte en PDF | EP08 | Implementada |
| [US42](#us42) | Correlacionar datos meteorológicos | EP08 | Implementada |
| [US43](#us43) | Ver tablero multiparcela | EP09 | Implementada |
| [US44](#us44) | Filtrar parcelas supervisadas | EP09 | Implementada |
| [US45](#us45) | Comparar parcelas | EP09 | Implementada |

## EP02 · Gestión de identidad y acceso

Como usuario deseo crear mi cuenta y acceder de forma segura para consultar solo la información que me corresponde.

<a id="us09"></a>

### US09 · Registrar cuenta de productor

Como visitante del segmento de productores deseo crear una cuenta en la plataforma para comenzar a monitorear mis parcelas.

- **Estado:** Implementada
- **Dónde está:** `/auth/register` → `/auth/register/:role` · `features/auth/role-selection`, `features/auth/registration`

**Criterios de aceptación**

**Escenario 1: Registro exitoso**  
**Dado que** el visitante solicita registrarse como productor  
**Cuando** envía datos válidos con un correo no registrado  
**Entonces** el sistema crea la cuenta con rol de productor  
**Y** confirma el registro  

**Escenario 2: Correo ya registrado**  
**Dado que** el visitante solicita registrarse como productor  
**Cuando** envía un correo que ya se encuentra registrado  
**Entonces** el sistema rechaza el registro  
**Y** informa que la cuenta ya existe  

<a id="us10"></a>

### US10 · Registrar cuenta de asesor

Como visitante del segmento de asesores deseo crear una cuenta profesional para gestionar las parcelas de mis clientes.

- **Estado:** Implementada
- **Dónde está:** `/auth/register/:role` · `features/auth/registration` (campo `cipNumber`)

**Criterios de aceptación**

**Escenario 1: Registro exitoso con rol de asesor**  
**Dado que** el visitante selecciona el registro como asesor técnico  
**Cuando** envía datos válidos con su número de colegiatura  
**Entonces** el sistema crea la cuenta con rol de asesor  
**Y** habilita las funciones de supervisión multiparcela  

**Escenario 2: Número de colegiatura faltante**  
**Dado que** el visitante selecciona el registro como asesor técnico  
**Cuando** envía sus datos sin número de colegiatura  
**Entonces** el sistema rechaza el registro  
**Y** indica que el número de colegiatura es obligatorio  

<a id="us11"></a>

### US11 · Iniciar sesión

Como usuario registrado deseo iniciar sesión en la plataforma para acceder a la información de mis parcelas.

- **Estado:** Implementada
- **Dónde está:** `/auth/login` · `features/auth/login`, `core/auth/auth.service.ts`, `core/auth/auth.guard.ts`

**Criterios de aceptación**

**Escenario 1: Autenticación exitosa**  
**Dado que** el usuario tiene una cuenta registrada  
**Cuando** envía credenciales válidas  
**Entonces** el sistema le concede acceso  
**Y** lo dirige al tablero de su rol  

**Escenario 2: Credenciales inválidas**  
**Dado que** el usuario tiene una cuenta registrada  
**Cuando** envía credenciales inválidas  
**Entonces** el sistema deniega el acceso  
**Y** informa el error sin revelar cuál dato es incorrecto  

<a id="us12"></a>

### US12 · Recuperar contraseña

Como usuario registrado deseo recuperar el acceso cuando olvido mi contraseña para no perder el control de mi cuenta.

- **Estado:** Implementada
- **Dónde está:** `/auth/recovery`, `/auth/reset/:token` · `features/auth/password`

**Criterios de aceptación**

**Escenario 1: Solicitud de recuperación**  
**Dado que** el usuario no recuerda su contraseña  
**Cuando** solicita la recuperación con su correo registrado  
**Entonces** el sistema envía un enlace de restablecimiento con vigencia limitada  

**Escenario 2: Enlace vencido**  
**Dado que** el usuario recibió un enlace de restablecimiento  
**Cuando** lo usa después de su vigencia  
**Entonces** el sistema rechaza el restablecimiento  
**Y** le permite solicitar un enlace nuevo  

<a id="us13"></a>

### US13 · Vincular asesor con productor

Como asesor técnico deseo vincularme a la cuenta de un productor que me autoriza para supervisar sus parcelas.

- **Estado:** Implementada
- **Dónde está:** Productor: `/app/my-advisor` (`features/account`). Asesor: `/app/advisor/clients` (`features/advisor/clients`) · `core/data/advisory-link.service.ts`

**Criterios de aceptación**

**Escenario 1: Aceptación de la vinculación**  
**Dado que** el asesor envía una solicitud de vinculación a un productor  
**Cuando** el productor acepta la solicitud  
**Entonces** el sistema otorga al asesor acceso de consulta a las parcelas del productor  

**Escenario 2: Revocación del acceso**  
**Dado que** existe una vinculación activa entre un asesor y un productor  
**Cuando** el productor revoca la vinculación  
**Entonces** el sistema retira de inmediato el acceso del asesor a esas parcelas  

<a id="us14"></a>

### US14 · Invitar familiar a parcela

Como productor deseo invitar a un familiar a consultar mis parcelas para que me ayude a vigilarlas cuando no estoy en el campo.

- **Estado:** Implementada
- **Dónde está:** `/app/my-family`, `/app/family-plots`, `/app/family-plots/:id` · `features/family`

**Criterios de aceptación**

**Escenario 1: Invitación aceptada**  
**Dado que** el productor envía una invitación al correo de un familiar  
**Cuando** el familiar acepta la invitación  
**Entonces** el sistema otorga al familiar acceso de consulta a las parcelas del productor  
**Y** le permite recibir las alertas de esas parcelas  

**Escenario 2: Invitación vencida**  
**Dado que** el productor envió una invitación hace más de siete días  
**Cuando** el familiar intenta aceptarla  
**Entonces** el sistema rechaza la invitación  
**Y** indica que el productor debe enviar una nueva  

## EP03 · Gestión de suscripciones y pagos

Como usuario deseo contratar y administrar mi plan para monitorear las parcelas que necesito.

<a id="us15"></a>

### US15 · Activar plan de suscripción

Como usuario registrado deseo seleccionar un plan de suscripción para habilitar el número de parcelas que necesito monitorear.

- **Estado:** Implementada
- **Dónde está:** `/app/subscription` · `shared/components/subscription-panel`, `core/data/subscription.service.ts`

**Criterios de aceptación**

**Escenario 1: Activación de plan de pago**  
**Dado que** el usuario selecciona un plan de pago  
**Cuando** completa el pago satisfactoriamente  
**Entonces** el sistema activa la suscripción  
**Y** habilita el número de parcelas del plan  

**Escenario 2: Pago rechazado**  
**Dado que** el usuario selecciona un plan de pago  
**Cuando** la pasarela rechaza el pago  
**Entonces** el sistema no activa la suscripción  
**Y** informa el motivo del rechazo  

<a id="us16"></a>

### US16 · Consultar estado de suscripción

Como usuario suscrito deseo consultar el estado y la vigencia de mi plan para anticipar su renovación.

- **Estado:** Implementada
- **Dónde está:** `/app/subscription` · `shared/components/subscription-panel`

**Criterios de aceptación**

**Escenario 1: Consulta de suscripción vigente**  
**Dado que** el usuario tiene una suscripción activa  
**Cuando** consulta la sección de suscripción  
**Entonces** el sistema muestra el plan contratado y la fecha de renovación  
**Y** muestra las parcelas usadas sobre el total disponible  

**Escenario 2: Suscripción vencida**  
**Dado que** la suscripción del usuario venció  
**Cuando** consulta la sección de suscripción  
**Entonces** el sistema informa que la suscripción no está vigente  
**Y** ofrece la opción de renovarla  

<a id="us17"></a>

### US17 · Controlar límite de parcelas

Como productor deseo conocer el límite de parcelas de mi plan para saber cuándo necesito ampliarlo.

- **Estado:** Implementada
- **Dónde está:** `/app/plots/new` · `features/plots/plot-form` (`planLimitReached`)

**Criterios de aceptación**

**Escenario 1: Registro dentro del límite**  
**Dado que** el productor tiene menos parcelas que el máximo de su plan  
**Cuando** registra una parcela nueva  
**Entonces** el sistema acepta el registro  
**Y** actualiza el número de parcelas disponibles  

**Escenario 2: Intento de exceder el límite**  
**Dado que** el productor alcanzó el máximo de parcelas de su plan  
**Cuando** intenta registrar una parcela adicional  
**Entonces** el sistema rechaza el registro  
**Y** informa la necesidad de ampliar el plan  

<a id="us18"></a>

### US18 · Cancelar suscripción

Como usuario suscrito deseo cancelar mi suscripción para dejar de pagar el cobro recurrente.

- **Estado:** Implementada
- **Dónde está:** `/app/subscription` · `shared/components/subscription-panel` (cancelación con confirmación)

**Criterios de aceptación**

**Escenario 1: Cancelación efectiva**  
**Dado que** el usuario tiene una suscripción de pago activa  
**Cuando** solicita la cancelación y confirma la acción  
**Entonces** el sistema programa el cese al término del periodo pagado  
**Y** conserva el acceso hasta esa fecha  

**Escenario 2: Cancelación no confirmada**  
**Dado que** el usuario solicita la cancelación  
**Cuando** no confirma la acción  
**Entonces** el sistema mantiene la suscripción activa sin cambios  

## EP04 · Gestión de fincas y parcelas

Como productor deseo organizar mis fincas, parcelas y cultivos para dar contexto agronómico a cada medición.

<a id="us19"></a>

### US19 · Registrar finca

Como productor deseo registrar mi finca para agrupar las parcelas que conduzco.

- **Estado:** Implementada
- **Dónde está:** `/app/plots/farms/new`, `/app/plots/farms/:id/edit` · `features/plots/farm-form`

**Criterios de aceptación**

**Escenario 1: Registro exitoso de finca**  
**Dado que** el productor solicita registrar una finca  
**Cuando** envía el nombre, el departamento, la provincia y el distrito  
**Entonces** el sistema registra la finca  
**Y** la asocia a la cuenta del productor  

**Escenario 2: Datos incompletos**  
**Dado que** el productor solicita registrar una finca  
**Cuando** envía los datos sin distrito  
**Entonces** el sistema rechaza el registro  
**Y** indica los campos obligatorios faltantes  

<a id="us20"></a>

### US20 · Registrar parcela

Como productor deseo registrar una parcela dentro de mi finca para definir la unidad que será monitoreada.

- **Estado:** Implementada
- **Dónde está:** `/app/plots/new` · `features/plots/plot-form`

**Criterios de aceptación**

**Escenario 1: Registro exitoso de parcela**  
**Dado que** el productor tiene al menos una finca registrada  
**Cuando** envía el nombre, la superficie en hectáreas y las coordenadas de la parcela  
**Entonces** el sistema registra la parcela  
**Y** la asocia a la finca indicada  

**Escenario 2: Superficie inválida**  
**Dado que** el productor registra una parcela en su finca  
**Cuando** envía una superficie menor o igual a cero  
**Entonces** el sistema rechaza el registro  
**Y** informa que la superficie debe ser mayor a cero  

<a id="us21"></a>

### US21 · Asignar cultivo a parcela

Como productor deseo asignar el cultivo sembrado en mi parcela para que las alertas se ajusten a su tolerancia.

- **Estado:** Implementada
- **Dónde está:** `/app/plots/new`, `/app/plots/:id/edit` · `features/plots/plot-form` (campo `cropId`)

**Criterios de aceptación**

**Escenario 1: Asignación de cultivo**  
**Dado que** el productor tiene una parcela registrada  
**Cuando** selecciona un cultivo del catálogo y confirma la asignación  
**Entonces** el sistema asocia el cultivo a la parcela  
**Y** adopta su umbral de salinidad para las alertas  

**Escenario 2: Cambio de cultivo entre campañas**  
**Dado que** una parcela tiene un cultivo asignado  
**Cuando** el productor asigna un cultivo distinto  
**Entonces** el sistema actualiza el umbral aplicable  
**Y** conserva el histórico de lecturas de la parcela  

<a id="us22"></a>

### US22 · Consultar catálogo de cultivos

Como productor deseo consultar los umbrales de tolerancia de los cultivos para comprender el criterio de las alertas.

- **Estado:** Parcial
- **Dónde está:** `features/plots/plot-form` (lista de cultivos con su umbral)
- **Qué falta:** Los cultivos se consultan dentro del formulario de parcela; no hay una vista de catálogo con búsqueda ni el mensaje de «sin resultados» del escenario 2.

**Criterios de aceptación**

**Escenario 1: Consulta del catálogo**  
**Dado que** el productor consulta el catálogo de cultivos  
**Cuando** la información termina de cargar  
**Entonces** el sistema muestra cada cultivo con su umbral de conductividad eléctrica y su clasificación de tolerancia  

**Escenario 2: Cultivo no encontrado**  
**Dado que** el productor busca un cultivo en el catálogo  
**Cuando** el cultivo no existe en el catálogo  
**Entonces** el sistema informa que no hay resultados  
**Y** sugiere seleccionar el cultivo más parecido  

<a id="us23"></a>

### US23 · Editar o dar de baja parcela

Como productor deseo modificar o dar de baja una parcela para mantener actualizada la información de mi finca.

- **Estado:** Parcial
- **Dónde está:** `/app/plots/:id/edit` · `features/plots/plot-form`
- **Qué falta:** Se edita la parcela, pero la Web no tiene la opción de darla de baja (escenarios 1 y 2).

**Criterios de aceptación**

**Escenario 1: Baja de parcela**  
**Dado que** el productor tiene una parcela sin dispositivo asociado  
**Cuando** solicita darla de baja y confirma la acción  
**Entonces** el sistema desactiva la parcela  
**Y** libera el cupo correspondiente de su plan  

**Escenario 2: Parcela con dispositivo asociado**  
**Dado que** la parcela tiene un dispositivo vinculado  
**Cuando** el productor solicita darla de baja  
**Entonces** el sistema rechaza la baja  
**Y** indica que primero debe desvincular el dispositivo  

## EP05 · Gestión de dispositivos IoT

Como productor deseo instalar y supervisar mis dispositivos para asegurar que las lecturas lleguen sin interrupciones.

<a id="us24"></a>

### US24 · Vincular dispositivo a parcela

Como productor deseo registrar mi dispositivo y asociarlo a una parcela para iniciar el monitoreo.

- **Estado:** Implementada
- **Dónde está:** `/app/plots/:id` · `features/plots/plot-detail/device-activation`

**Criterios de aceptación**

**Escenario 1: Vinculación exitosa**  
**Dado que** el productor posee un dispositivo con un código de activación válido y no vinculado  
**Cuando** registra el código y selecciona una parcela  
**Entonces** el sistema vincula el dispositivo a la parcela  
**Y** lo marca como activo  

**Escenario 2: Dispositivo ya vinculado**  
**Dado que** el dispositivo se encuentra vinculado a otra parcela  
**Cuando** el productor intenta vincularlo nuevamente  
**Entonces** el sistema rechaza la operación  
**Y** informa que el dispositivo ya está en uso  

<a id="us25"></a>

### US25 · Monitorear estado del dispositivo

Como productor deseo conocer el estado operativo de mis dispositivos para detectar fallas antes de que falten datos.

- **Estado:** Parcial
- **Dónde está:** `/app/devices` · `features/devices` (estado, batería y última conexión)
- **Qué falta:** La Web muestra el estado, la batería y la última conexión; no avisa al usuario cuando el dispositivo queda fuera de línea.

**Criterios de aceptación**

**Escenario 1: Dispositivo operativo**  
**Dado que** un dispositivo reporta lecturas dentro del intervalo esperado  
**Cuando** el productor consulta sus dispositivos  
**Entonces** el sistema muestra el dispositivo como en línea con su nivel de batería  

**Escenario 2: Dispositivo sin comunicación**  
**Dado que** un dispositivo no reporta lecturas durante el intervalo límite  
**Cuando** el sistema evalúa el estado de los dispositivos  
**Entonces** el sistema marca el dispositivo como fuera de línea  
**Y** notifica al usuario responsable  

**Escenario 3: Batería baja**  
**Dado que** un dispositivo reporta una batería inferior al umbral crítico  
**Cuando** el sistema procesa la lectura  
**Entonces** el sistema notifica al usuario responsable la necesidad de recarga o reemplazo  

<a id="us26"></a>

### US26 · Calibrar dispositivo

Como asesor técnico deseo calibrar un dispositivo con un resultado de laboratorio para mejorar la exactitud de sus lecturas.

- **Estado:** Implementada
- **Dónde está:** `/app/advisor/calibration` · `features/advisor/calibration`

**Criterios de aceptación**

**Escenario 1: Registro de calibración**  
**Dado que** el asesor dispone de un resultado de laboratorio de la parcela  
**Cuando** registra el valor de referencia y la fecha del muestreo  
**Entonces** el sistema calcula el factor de corrección  
**Y** lo aplica a las lecturas posteriores del dispositivo  

**Escenario 2: Valor de referencia inválido**  
**Dado que** el asesor registra una calibración  
**Cuando** ingresa un valor de referencia negativo  
**Entonces** el sistema rechaza la calibración  
**Y** informa que el valor debe ser mayor o igual a cero  

## EP06 · Monitoreo de salinidad del suelo

Como productor deseo conocer la salinidad actual e histórica de mis parcelas para decidir cuándo actuar.

<a id="us27"></a>

### US27 · Consultar estado de parcela

Como productor deseo conocer el estado actual de salinidad de mi parcela para saber si debo actuar.

- **Estado:** Implementada
- **Dónde está:** `/app/plots/:id` · `features/plots/plot-detail`

**Criterios de aceptación**

**Escenario 1: Consulta con lecturas disponibles**  
**Dado que** la parcela tiene un dispositivo activo con lecturas recientes  
**Cuando** el productor consulta la parcela  
**Entonces** el sistema muestra el nivel de salinidad como riesgo alto, medio o bajo  
**Y** muestra la fecha de la última medición y la acción recomendada  

**Escenario 2: Consulta sin lecturas recientes**  
**Dado que** la parcela no registra lecturas dentro del periodo esperado  
**Cuando** el productor consulta la parcela  
**Entonces** el sistema informa que la información no está actualizada  
**Y** indica la fecha de la última medición disponible  

<a id="us28"></a>

### US28 · Consultar histórico de lecturas

Como productor deseo consultar el histórico de mediciones de una parcela para comprender su evolución.

- **Estado:** Parcial
- **Dónde está:** `/app/plots/:id` · `shared/components/trend-chart`, `shared/components/plot-history`
- **Qué falta:** Se muestra la serie histórica, pero no hay selección de rango de fechas (escenario 1).

**Criterios de aceptación**

**Escenario 1: Consulta del histórico por periodo**  
**Dado que** la parcela cuenta con lecturas almacenadas  
**Cuando** el productor selecciona un rango de fechas  
**Entonces** el sistema muestra la serie de conductividad eléctrica, humedad y temperatura de ese rango  

**Escenario 2: Periodo sin lecturas**  
**Dado que** la parcela no tiene lecturas en el rango seleccionado  
**Cuando** el productor consulta el histórico  
**Entonces** el sistema informa que no hay lecturas en ese periodo  
**Y** sugiere el último periodo con datos  

<a id="us29"></a>

### US29 · Visualizar tendencia de salinidad

Como asesor técnico deseo visualizar la tendencia de salinidad de una parcela para anticipar su evolución.

- **Estado:** Implementada
- **Dónde está:** `core/data/salinity-trend.ts`, `shared/components/trend-chart.ts`, `shared/components/plot-history.ts`

**Criterios de aceptación**

**Escenario 1: Cálculo de la tendencia**  
**Dado que** la parcela cuenta con al menos treinta lecturas en el periodo  
**Cuando** el asesor consulta la tendencia  
**Entonces** el sistema muestra la línea de tendencia  
**Y** clasifica su dirección como ascendente, estable o descendente  

**Escenario 2: Datos insuficientes**  
**Dado que** la parcela cuenta con menos de treinta lecturas en el periodo  
**Cuando** el asesor consulta la tendencia  
**Entonces** el sistema informa que los datos son insuficientes para calcular una tendencia confiable  

<a id="us30"></a>

### US30 · Registrar resultado de laboratorio

Como asesor técnico deseo registrar el resultado de un análisis de laboratorio para contrastarlo con las lecturas del dispositivo.

- **Estado:** Parcial
- **Dónde está:** `/app/advisor/calibration` · `features/advisor/calibration` (campos de laboratorio)
- **Qué falta:** El resultado se guarda con la calibración, pero no se dibuja sobre la serie histórica de la parcela.

**Criterios de aceptación**

**Escenario 1: Registro de resultado**  
**Dado que** el asesor dispone de un resultado de laboratorio  
**Cuando** registra la conductividad eléctrica, la fecha de muestreo y el laboratorio emisor  
**Entonces** el sistema almacena el resultado  
**Y** lo representa sobre la serie histórica de la parcela  

**Escenario 2: Fecha de muestreo futura**  
**Dado que** el asesor registra un resultado de laboratorio  
**Cuando** ingresa una fecha de muestreo posterior a la fecha actual  
**Entonces** el sistema rechaza el registro  
**Y** indica que la fecha no puede ser futura  

## EP07 · Control de alertas y notificaciones

Como productor deseo recibir y gestionar alertas de salinidad para actuar antes de que el cultivo sufra daño.

<a id="us31"></a>

### US31 · Generar alerta por umbral

Como productor deseo que el sistema genere una alerta cuando la salinidad supera el umbral de mi cultivo para enterarme del riesgo a tiempo.

- **Estado:** Implementada
- **Dónde está:** `/app/alerts` · `features/alerts/alerts-center` (la alerta la genera el Backend; la Web la muestra)

**Criterios de aceptación**

**Escenario 1: Umbral excedido**  
**Dado que** la parcela tiene un cultivo con un umbral definido  
**Cuando** el sistema procesa una lectura compensada que supera el umbral  
**Entonces** el sistema genera una alerta con la severidad correspondiente al exceso  

**Escenario 2: Lectura dentro del umbral**  
**Dado que** la parcela tiene un cultivo con un umbral definido  
**Cuando** el sistema procesa una lectura compensada que no supera el umbral  
**Entonces** el sistema no genera ninguna alerta  

**Escenario 3: Alerta activa sin reconocer**  
**Dado que** la parcela tiene una alerta activa no reconocida  
**Cuando** el sistema procesa otra lectura con la misma severidad  
**Entonces** el sistema no genera una alerta duplicada  

<a id="us33"></a>

### US33 · Consultar acción recomendada

Como productor deseo ver qué acción tomar ante una alerta para actuar aunque no domine los términos técnicos.

- **Estado:** Implementada
- **Dónde está:** `shared/components/alert-guidance.ts`

**Criterios de aceptación**

**Escenario 1: Recomendación disponible**  
**Dado que** se generó una alerta para una parcela con cultivo asignado  
**Cuando** el productor abre la alerta  
**Entonces** el sistema muestra en lenguaje sencillo la acción recomendada  
**Y** explica el motivo con el valor medido y el umbral del cultivo  

**Escenario 2: Parcela sin cultivo asignado**  
**Dado que** la parcela de la alerta no tiene cultivo asignado  
**Cuando** el productor abre la alerta  
**Entonces** el sistema muestra una recomendación general  
**Y** sugiere asignar el cultivo para obtener una recomendación precisa  

<a id="us34"></a>

### US34 · Compartir alerta por WhatsApp

Como productor deseo compartir una alerta por WhatsApp para coordinar la acción con mi familia o mi asesor.

- **Estado:** Implementada
- **Dónde está:** `shared/components/alert-guidance.ts` (enlace de WhatsApp)

**Criterios de aceptación**

**Escenario 1: Alerta compartida**  
**Dado que** el productor consulta una alerta  
**Cuando** solicita compartirla por WhatsApp  
**Entonces** el sistema genera un mensaje con la parcela, el nivel de salinidad, la fecha y la acción recomendada  
**Y** abre WhatsApp con el mensaje listo para enviar  

**Escenario 2: WhatsApp no disponible**  
**Dado que** el teléfono del productor no tiene WhatsApp instalado  
**Cuando** el productor solicita compartir la alerta por WhatsApp  
**Entonces** el sistema informa que la aplicación no está disponible  
**Y** ofrece copiar el mensaje  

<a id="us35"></a>

### US35 · Consultar centro de notificaciones

Como productor deseo consultar todas mis alertas en un solo lugar para revisar las que no atendí en su momento.

- **Estado:** Implementada
- **Dónde está:** `/app/alerts` · `features/alerts/alerts-center`; asesor: `features/advisor/alerts`

**Criterios de aceptación**

**Escenario 1: Consulta de alertas**  
**Dado que** el productor accede al centro de notificaciones  
**Cuando** la información termina de cargar  
**Entonces** el sistema muestra las alertas de la más reciente a la más antigua  
**Y** diferencia las reconocidas de las pendientes  

**Escenario 2: Sin alertas registradas**  
**Dado que** el productor no tiene alertas registradas  
**Cuando** accede al centro de notificaciones  
**Entonces** el sistema informa que no hay alertas  

<a id="us36"></a>

### US36 · Reconocer alerta

Como productor deseo marcar una alerta como atendida para distinguir lo pendiente de lo resuelto.

- **Estado:** Parcial
- **Dónde está:** `features/alerts/alerts-center`, `features/advisor/alerts` (botón reconocer)
- **Qué falta:** Se reconoce la alerta, pero la vista no muestra quién la reconoció ni cuándo (escenario 2).

**Criterios de aceptación**

**Escenario 1: Reconocimiento de alerta**  
**Dado que** el productor tiene una alerta pendiente  
**Cuando** la marca como reconocida  
**Entonces** el sistema registra el reconocimiento con su fecha y el usuario que lo realizó  

**Escenario 2: Alerta ya reconocida**  
**Dado que** la alerta ya fue reconocida por otro usuario  
**Cuando** el productor intenta reconocerla  
**Entonces** el sistema informa quién y cuándo la reconoció  

<a id="us37"></a>

### US37 · Registrar acción correctiva

Como productor deseo registrar la acción que ejecuté ante una alerta para dar seguimiento a su efecto.

- **Estado:** Implementada
- **Dónde está:** `features/alerts/corrective-action-dialog`, `shared/components/action-entry.ts`

**Criterios de aceptación**

**Escenario 1: Registro de acción**  
**Dado que** existe una alerta reconocida  
**Cuando** el productor registra el tipo de acción correctiva y su fecha  
**Entonces** el sistema asocia la acción a la alerta  
**Y** la representa sobre la serie histórica de la parcela  

**Escenario 2: Alerta sin reconocer**  
**Dado que** la alerta sigue pendiente  
**Cuando** el productor intenta registrar una acción correctiva  
**Entonces** el sistema indica que primero debe reconocer la alerta  

<a id="us38"></a>

### US38 · Configurar preferencias de notificación

Como productor deseo definir qué alertas recibo y por qué medio para no recibir avisos innecesarios.

- **Estado:** No implementada
- **Dónde está:** —
- **Qué falta:** `SalinityAlertingApi.myNotificationPreference()` existe, pero ninguna pantalla la usa ni permite editar las preferencias.

**Criterios de aceptación**

**Escenario 1: Ajuste de preferencias**  
**Dado que** el productor accede a sus preferencias de notificación  
**Cuando** modifica la severidad mínima y el canal de entrega  
**Entonces** el sistema aplica la configuración a las notificaciones posteriores  

**Escenario 2: Todos los canales desactivados**  
**Dado que** el productor edita sus preferencias  
**Cuando** intenta desactivar todos los canales de entrega  
**Entonces** el sistema rechaza el cambio  
**Y** indica que las alertas de severidad alta requieren al menos un canal  

## EP08 · Generación de reportes y análisis

Como usuario deseo visualizar el estado de las parcelas y exportar reportes para sustentar mis decisiones.

<a id="us39"></a>

### US39 · Ver tablero del productor

Como productor deseo visualizar el estado de todas mis parcelas en una sola pantalla para identificar cuál requiere atención.

- **Estado:** Implementada
- **Dónde está:** `/app/home` · `features/dashboard`

**Criterios de aceptación**

**Escenario 1: Consulta del tablero**  
**Dado que** el productor tiene parcelas con dispositivos activos  
**Cuando** accede al tablero principal  
**Entonces** el sistema muestra cada parcela con su categoría de salinidad actual  
**Y** destaca las parcelas en estado crítico  

**Escenario 2: Productor sin parcelas**  
**Dado que** el productor no tiene parcelas registradas  
**Cuando** accede al tablero principal  
**Entonces** el sistema informa que no hay parcelas  
**Y** ofrece la opción de registrar la primera parcela  

<a id="us40"></a>

### US40 · Generar reporte de parcela

Como asesor técnico deseo generar el reporte de una parcela por periodo para entregarlo a mi cliente.

- **Estado:** Implementada
- **Dónde está:** `/app/advisor/reports` · `features/advisor/reports` (`POST /plot-reports`)

**Criterios de aceptación**

**Escenario 1: Generación de reporte**  
**Dado que** el asesor selecciona una parcela y un rango de fechas  
**Cuando** solicita la generación del reporte  
**Entonces** el sistema produce un reporte con las lecturas, la tendencia, las alertas y las acciones correctivas del periodo  

**Escenario 2: Periodo sin datos**  
**Dado que** la parcela no tiene lecturas en el rango seleccionado  
**Cuando** el asesor solicita el reporte  
**Entonces** el sistema no genera el reporte  
**Y** informa que no hay datos en ese periodo  

<a id="us41"></a>

### US41 · Exportar reporte en PDF

Como asesor técnico deseo exportar el reporte en PDF para compartirlo con mi cliente por los medios que ya utilizo.

- **Estado:** Implementada
- **Dónde está:** `/app/advisor/reports` · `features/advisor/reports` (`GET /plot-reports/{id}/export`)

**Criterios de aceptación**

**Escenario 1: Exportación exitosa**  
**Dado que** el asesor generó un reporte de parcela  
**Cuando** solicita su exportación  
**Entonces** el sistema entrega el reporte en PDF con las visualizaciones y los datos de la pantalla  

**Escenario 2: Falla en la exportación**  
**Dado que** el asesor solicita la exportación de un reporte  
**Cuando** el archivo no se puede generar  
**Entonces** el sistema informa el error  
**Y** permite reintentar la exportación  

<a id="us42"></a>

### US42 · Correlacionar datos meteorológicos

Como asesor técnico deseo ver la precipitación junto con las lecturas de la parcela para interpretar las variaciones de salinidad.

- **Estado:** Implementada
- **Dónde está:** `shared/components/plot-history.ts` (detalle de parcela del asesor y del familiar), `shared/components/trend-chart.ts`, `core/api/weather.api.ts` (Open-Meteo)

**Criterios de aceptación**

**Escenario 1: Consulta con datos meteorológicos**  
**Dado que** la parcela tiene coordenadas registradas  
**Cuando** el asesor consulta la serie histórica  
**Entonces** el sistema superpone la precipitación del servicio meteorológico sobre la serie de conductividad eléctrica  

**Escenario 2: Servicio externo no disponible**  
**Dado que** el servicio meteorológico externo no responde  
**Cuando** el asesor consulta la serie histórica  
**Entonces** el sistema presenta las lecturas propias  
**Y** informa que la información meteorológica no está disponible  

## EP09 · Supervisión multiparcela del asesor

Como asesor técnico deseo supervisar varias parcelas a la vez para atender a más productores con menos visitas.

<a id="us43"></a>

### US43 · Ver tablero multiparcela

Como asesor técnico deseo visualizar todas las parcelas que superviso en una sola pantalla para priorizar mis visitas.

- **Estado:** Implementada
- **Dónde está:** `/app/home` del asesor · `features/advisor/home`

**Criterios de aceptación**

**Escenario 1: Consulta del tablero multiparcela**  
**Dado que** el asesor está vinculado a productores con parcelas activas  
**Cuando** accede a su tablero  
**Entonces** el sistema muestra cada parcela supervisada con su productor, su cultivo y su categoría de salinidad  

**Escenario 2: Asesor sin vinculaciones**  
**Dado que** el asesor no tiene productores vinculados  
**Cuando** accede a su tablero  
**Entonces** el sistema informa que no supervisa parcelas  
**Y** ofrece enviar una solicitud de vinculación  

<a id="us44"></a>

### US44 · Filtrar parcelas supervisadas

Como asesor técnico deseo ordenar y filtrar mis parcelas por criticidad, cultivo o cliente para encontrar lo relevante rápidamente.

- **Estado:** Implementada
- **Dónde está:** `/app/plots` del asesor · `features/advisor/plots`

**Criterios de aceptación**

**Escenario 1: Ordenamiento por criticidad**  
**Dado que** el asesor visualiza su tablero multiparcela  
**Cuando** ordena por nivel de salinidad descendente  
**Entonces** el sistema presenta primero las parcelas en estado crítico  

**Escenario 2: Filtro sin resultados**  
**Dado que** el asesor visualiza su tablero multiparcela  
**Cuando** aplica un filtro que no coincide con ninguna parcela  
**Entonces** el sistema informa que no hay resultados  
**Y** ofrece limpiar los filtros  

<a id="us45"></a>

### US45 · Comparar parcelas

Como asesor técnico deseo comparar la evolución de varias parcelas para identificar patrones y aislar causas.

- **Estado:** Implementada
- **Dónde está:** `/app/advisor/compare` · `features/advisor/comparison`

**Criterios de aceptación**

**Escenario 1: Comparación de series**  
**Dado que** el asesor selecciona entre dos y cuatro parcelas supervisadas  
**Cuando** solicita la comparación para un rango de fechas  
**Entonces** el sistema presenta las series de conductividad eléctrica sobre un mismo eje temporal  

**Escenario 2: Selección fuera de rango**  
**Dado que** el asesor selecciona una sola parcela o más de cuatro  
**Cuando** solicita la comparación  
**Entonces** el sistema no realiza la comparación  
**Y** indica que debe elegir entre dos y cuatro parcelas
