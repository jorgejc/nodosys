# NodoSys — Documentación Técnica

**Sistema de gestión para nodos territoriales**
Institución Universitaria Digital de Antioquia

Autor: Jorge Armando Julio Cruz — Docente Enlace, Nodo de Proximidad Arboletes
Versión: 1.0
Fecha: Julio de 2026

---

## 1. Descripción general

NodoSys es una aplicación web que centraliza y automatiza la gestión operativa de los nodos de proximidad de la IU Digital. Sustituye procesos que se realizaban manualmente en hojas de cálculo, documentos de texto y carpetas compartidas, unificándolos en una sola plataforma con control de acceso por rol y trazabilidad.

### Problema que resuelve

La red de nodos territoriales opera con información dispersa: los inventarios se llevan en archivos locales, los planes de trabajo en formatos Word individuales, las solicitudes de recursos por correo, y las bitácoras de los procesos formativos en documentos sueltos. Esto genera duplicidad, pérdida de evidencias, dificultad para consolidar reportes institucionales y ausencia de trazabilidad auditables.

### Alcance funcional

El sistema cubre seis dominios:

- Gestión de inventarios por nodo, con ubicación física y control de unidades
- Planes de trabajo docente en formato institucional, organizados por ejes misionales
- Solicitudes de actividad y recursos, con flujo de autorización
- Procesos formativos con bitácoras de sesiones y registro de asistencia
- Reportes institucionales en PDF y Excel para todos los módulos
- Administración de usuarios con control de acceso basado en roles

---

## 2. Arquitectura

### 2.1 Visión general

NodoSys sigue una arquitectura de tres capas desplegada en la nube:

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│    Frontend     │────▶│   Backend / API  │────▶│  Base de datos  │
│  React 18+Vite  │     │   NestJS 10 + TS │     │   PostgreSQL    │
│    (Vercel)     │◀────│     (Render)     │◀────│   (Supabase)    │
└─────────────────┘     └──────────────────┘     └─────────────────┘
```

La autenticación se realiza mediante JSON Web Tokens (JWT). El token transporta el identificador del usuario, su rol y su nodo asignado, información que el backend usa para aplicar las reglas de autorización en cada petición.

### 2.2 Stack tecnológico

**Frontend**
- React 18 con Vite como bundler
- TailwindCSS para estilos
- TanStack Query para gestión de estado del servidor y caché
- Zustand para estado global de la aplicación
- React Router para navegación
- jsPDF y ExcelJS para generación de documentos en cliente

**Backend**
- NestJS 10 sobre Node.js
- TypeScript
- TypeORM como ORM
- Passport + JWT para autenticación
- class-validator para validación de DTOs
- pdfmake y ExcelJS para generación de reportes en servidor

**Infraestructura**
- Monorepo gestionado con pnpm
- PostgreSQL como motor de base de datos
- Supabase como proveedor de base de datos en producción
- Render para el despliegue del backend
- Vercel para el despliegue del frontend
- Git con flujo de ramas (main, develop, feature/*)

### 2.3 Estructura del repositorio

```
nodosys/
├── apps/
│   ├── backend/
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   ├── auth/           Autenticación y JWT
│   │   │   │   ├── users/          Gestión de usuarios
│   │   │   │   ├── inventory/      Inventarios por nodo
│   │   │   │   ├── workplan/       Planes de trabajo
│   │   │   │   ├── activities/     Solicitudes de actividad
│   │   │   │   ├── processes/      Procesos formativos
│   │   │   │   ├── sessions/       Sesiones y bitácoras
│   │   │   │   ├── catalogs/       Catálogos maestros
│   │   │   │   └── reports/        Generación de reportes
│   │   │   ├── database/           Scripts SQL de migración
│   │   │   ├── security/           Suite de pruebas de seguridad
│   │   │   └── config/             Configuración
│   └── frontend/
│       └── src/
│           ├── pages/              Vistas por módulo
│           ├── components/         Componentes reutilizables
│           ├── services/           Clientes HTTP por módulo
│           ├── hooks/              Hooks personalizados (useAuth)
│           ├── layouts/            Estructura de la aplicación
│           └── types/              Definiciones TypeScript
```

---

## 3. Modelo de datos

### 3.1 Entidades principales

**nodos** — Nodos territoriales de la institución. Cada nodo tiene nombre, ciudad, departamento y un ámbito (`scope`) que distingue entre nodos departamentales (recursos gestionados por la IU Digital) y nacionales (recursos del gobierno nacional). Actualmente hay 19 nodos registrados.

**users** — Usuarios del sistema. Cada usuario tiene un rol que determina sus permisos, y opcionalmente un nodo asignado (`nodo_id`), una facultad (`faculty_id`) y un programa (`program_id`). Los roles administrativos no requieren nodo, ya que su alcance lo define el rol.

**inventory_items / inventory_units / inventory_movements** — Inventario por nodo. Un ítem representa un tipo de bien; las unidades son ejemplares individuales con seguimiento propio; los movimientos registran préstamos y devoluciones. Los ítems incluyen ubicación física opcional (tipo de ubicación, gabinete, entrepaño o nota libre).

**work_plans / work_plan_axes / axis_activities** — Planes de trabajo docente. Un plan pertenece a un docente y se organiza en ejes; cada eje contiene tareas (`axis_activities`).

**activity_requests** — Solicitudes de actividad y recursos. Pueden estar vinculadas a una sesión de un proceso (`session_id`) o existir de forma independiente. Incluyen estrategia, municipio, detalle de recursos, tipo de pago, participantes estimados y disponibilidad de proveedor con factura electrónica.

**processes** — Procesos formativos (cursos, clubes, talleres). Actúa como contenedor de sesiones y, opcionalmente, de actividades. Se clasifica por estrategia institucional y eje misional, y define la plantilla de sesión que usarán sus bitácoras.

**course_sessions / session_moments / session_attendees / session_evidences** — Bitácoras de sesión. Una sesión documenta un encuentro con su fecha, tema, asistentes y evidencias. Según la plantilla del proceso padre, puede incluir los tres momentos pedagógicos, una descripción libre, o campos técnicos de investigación.

**process_participants** — Lista única de participantes de un proceso: nombres, apellidos, tipo de documento (CC, TI, RC, PA, CE), número de documento, teléfono y correo. La columna `match_key` identifica a la persona dentro del proceso (`doc:` + documento normalizado, o `name:` + nombre normalizado si no hay documento) y es única por proceso. En las sesiones de un proceso, cada fila de `session_attendees` apunta a un participante mediante `participant_id`; las sesiones de actividades siguen usando nombre y documento libres.

### 3.2 Catálogos maestros

Para evitar redundancia y garantizar consistencia, cuatro conjuntos de datos se gestionan como tablas de catálogo en lugar de texto libre:

| Catálogo | Registros | Contenido |
|---|---|---|
| `faculties` | 4 | Facultades de la institución con su correo de decanatura |
| `programs` | 18 | Programas académicos, vinculados a su facultad |
| `strategies` | 8 | Estrategias institucionales |
| `municipalities` | 129 | 125 municipios de Antioquia más 4 sedes nacionales |
| `mission_axes` | 8 | Ejes misionales, con estructura jerárquica de dos niveles |

Los catálogos se siembran de forma idempotente al arrancar la aplicación y también mediante script SQL, para que la migración sea autosuficiente.

### 3.3 Aislamiento por nodo

El aislamiento de datos por nodo es la característica más crítica del sistema. Los inventarios, actividades y procesos de cada nodo son visibles únicamente para el personal de ese nodo y para los roles con alcance institucional. Esta separación se aplica en el backend mediante el `nodo_id` que viaja en el JWT, no en la interfaz.

---

## 4. Módulos funcionales

### 4.1 Inventario

Gestiona los bienes de cada nodo. Cada ítem pertenece a una categoría y a un nodo, y puede desglosarse en unidades individuales con seguimiento de préstamos.

La ubicación física es opcional y admite dos modalidades: ubicación en gabinete (con número de gabinete y entrepaño, con sugerencias basadas en los gabinetes ya usados en ese nodo) o mobiliario suelto (con una nota de ubicación libre). El diseño es deliberadamente permisivo: un ítem puede guardarse sin ubicación y completarse después.

### 4.2 Planes de trabajo

Implementa el formato institucional de plan de trabajo docente. Un plan se organiza en ejes misionales, y cada eje contiene las tareas comprometidas por el docente. Los planes se listan agrupados por facultad, con filtros por nombre, documento, facultad y programa.

Las tareas del plan pueden vincularse con procesos formativos, de modo que la bitácora de un proceso queda accesible desde la tarea del plan que lo respalda.

### 4.3 Actividades y recursos

Registra las solicitudes de actividad que requieren autorización de recursos (viáticos, transporte, alimentación). Una actividad puede vincularse a una sesión específica de un proceso, o existir de forma independiente para salidas puntuales.

Para procesos recurrentes, el sistema permite precargar los datos de la última actividad del proceso mediante un botón explícito, evitando reescribir información que se repite entre sesiones.

### 4.4 Procesos formativos y bitácoras

Un proceso agrupa las sesiones de una iniciativa formativa. Se clasifica por estrategia institucional y eje misional, y define qué plantilla usarán sus sesiones:

- **Tres momentos** — Metodología pedagógica de explorar, crear y consolidar, con objetivo, metodología, materiales y duración por momento.
- **Descripción libre** — Para reuniones, visitas y actividades de relacionamiento. Registra qué se hizo sin estructura pedagógica.
- **Investigación** — Para procesos técnicos. Incluye tema técnico, herramienta o simulador utilizado, desarrollo y resultados.

Todas las plantillas comparten los campos comunes: fecha, horario, tema, lugar, lista de asistentes, descripción de la experiencia y evidencias.

El sistema calcula automáticamente la certificabilidad de cada asistente según su número de ausencias.

#### Participantes del proceso y asistencia

- **Lista única.** Los participantes viven en el proceso, no en la sesión. Se pueden agregar al crear el proceso (se guardan en la misma transacción), desde la pestaña *Participantes* del proceso o desde el formulario de edición, y también desde cualquier sesión. Un participante agregado desde una sesión queda disponible para todo el proceso y se marca como asistente de esa sesión.
- **Campos obligatorios.** Para participantes nuevos son obligatorios los nombres, los apellidos, y el tipo y número de documento; el teléfono y el correo son opcionales. No se admiten dos participantes con el mismo documento normalizado (sin espacios y sin distinguir mayúsculas) en un mismo proceso.
- **Asistencia por sesión.** En una sesión de proceso se muestra la lista del proceso y se marca quién asistió. Cada marca se guarda como una fila de `session_attendees` con `participant_id` y `attended`. Desmarcar no borra la fila, la deja en `attended = false`. Si un participante no tiene fila en una sesión, cuenta como inasistencia. En esa fila también se guarda una copia de `full_name` y `document_number` tomada al crearla, que no se actualiza si después se edita al participante. La aplicación siempre lee los datos del participante.
- **Quitar participantes.** Solo se puede quitar a un participante si no tiene asistencias marcadas. Si tiene alguna, primero hay que desmarcarla en cada sesión.
- **Sesiones de actividades.** Las sesiones que dependen de una actividad, sin proceso, conservan la lista de asistentes escrita a mano y el reporte de asistencia por actividad. En las sesiones de proceso, los endpoints de esa lista (`/sessions/:id/attendees`) responden 400.
- **Permisos.** Ver la lista y exportarla requiere acceso al proceso (administrador o creador). Agregar, editar o quitar participantes desde el proceso requiere poder editarlo (administrador o creador). Marcar asistencia y agregar participantes desde una sesión requiere poder gestionar esa sesión, con la misma regla que se aplicaba antes a los asistentes.
- **Exportar a Excel.** `GET /processes/:id/participants/excel` genera con ExcelJS un archivo .xlsx con nombres, apellidos, tipo y número de documento, teléfono y correo. El documento y el teléfono se guardan como texto para que Excel no los convierta en números.
- **Endpoints.**
  - Proceso: `GET/POST /processes/:id/participants` y `PATCH/DELETE /processes/:id/participants/:pid`.
  - Sesión: `GET /sessions/:id/participants` (lista del proceso con la asistencia de esa sesión), `POST /sessions/:id/participants` (agrega un participante y marca su asistencia) y `PUT /sessions/:id/attendance/:participantId` (marca o desmarca la asistencia).

#### Migración de la asistencia existente

`migration-participantes-proceso.sql` convierte las listas por sesión en la lista del proceso. Se puede ejecutar varias veces y no borra datos:

1. Crea la tabla, el enum, la columna `participant_id` y los índices con `IF NOT EXISTS`.
2. Define la función `participant_match_key(nombre, documento)`, que aplica la misma normalización que el backend.
3. Toma las filas de asistencia de sesiones de proceso que todavía no tienen participante y las agrupa por proceso y `match_key`. Crea un participante por persona con el nombre de su registro más reciente y el documento que tenía. Usa `ON CONFLICT DO NOTHING` para no duplicar.
4. Los registros anteriores solo tenían nombre completo. Ese nombre queda en *Nombres*, *Apellidos* queda vacío y el tipo de documento sin valor. La interfaz los marca como "por completar" para corregirlos a mano. No se parten automáticamente porque no hay forma confiable de separar nombres y apellidos.
5. Conecta cada fila con su participante. Si la misma persona aparece más de una vez en una sesión, se conecta una sola fila (gana la que dice asistió) y las demás quedan intactas, sin conectar y fuera de los cálculos.
6. No se modifica ni se borra ninguna fila existente de `session_attendees`, aparte de llenarle `participant_id`. Las filas que ya tienen participante, y las repetidas de una sesión donde la persona ya está conectada, se excluyen en las siguientes ejecuciones, incluso si después se cambia el documento del participante.

En desarrollo, `synchronize` crea la estructura, pero este script se tiene que ejecutar igual para copiar los datos existentes.

### 4.5 Reportes

Genera informes en PDF y Excel para inventarios, planes de trabajo, actividades y usuarios. Los PDF incorporan el encabezado y pie de página institucional de la IU Digital.

Los reportes están disponibles tanto desde un módulo central como desde botones de exportación dentro de cada módulo, y respetan los permisos del usuario: cada rol solo puede generar reportes de los datos a los que tiene acceso.

Para procesos, existe además una bitácora consolidada que reúne todas las sesiones de un proceso en un único documento, incluyendo el resumen de asistencia y certificabilidad.

#### Bitácora consolidada del proceso

Se genera en el cliente (`apps/frontend/src/utils/pdfProcess.ts`) a partir del endpoint `GET /processes/:id/report`, que antes de construir la respuesta aplica la misma validación de acceso que la consulta del proceso.

- **Contenido por sesión.** Cada sesión muestra su encabezado, horario y lugar, momentos pedagógicos o campos de investigación, experiencia y evidencias. La lista de asistentes no se repite por sesión.
- **Matriz de asistencia.** Al final del documento se incluye una única matriz: una fila por estudiante, una columna angosta por sesión (S1…Sn, marcada con "X" cuando asistió), el total de asistencias sobre el total de sesiones del proceso (por ejemplo, "8/12") y la columna Certificable. Encima se indica el total de sesiones y debajo una leyenda relaciona cada Sn con su fecha (dd/mm/aaaa).
- **Consolidación por estudiante.** Cada participante del proceso es una fila de la matriz, aunque no tenga ninguna asistencia. Una sesión cuenta como asistida si existe una fila de `session_attendees` con su `participant_id` y `attended = true`; si no, cuenta como inasistencia. La columna Documento muestra el tipo y el número.
- **Totales.** El denominador es el número total de sesiones del proceso. Las faltas se calculan como total de sesiones − sesiones asistidas, y el estudiante es certificable con 4 faltas o menos.
- **Procesos largos.** Cuando hay más de 14 sesiones, la matriz se divide en bloques de hasta 14 columnas que repiten número, nombre y documento, para que quepa en A4 vertical. Las columnas Total y Certificable aparecen en el último bloque.
- **Respuesta del endpoint.** Además de `sessions`, `totalSessions` y `dateRange`, incluye `sessionsIndex` (orden, id, número y fecha de cada sesión). Por cada estudiante, `consolidatedAttendance` trae `participantId`, `documentType`, `documentNumber`, el arreglo `attendance` (en el mismo orden que `sessionsIndex`), `sessionsAttended`, `absences` y `certifiable`.

#### Bitácora individual de sesión

La cabecera incluye número de sesión, fecha, hora de inicio y fin, duración (calculada con las horas registradas), lugar, docente, asistentes (cuántos asistieron del total de la lista) y tema. Conserva la lista de asistencia de ese día con espacio para firma. En las sesiones de proceso, la lista son todos los participantes del proceso con su marca de ese día; en las sesiones de actividades, la lista escrita a mano.

---

### 4.6 Navegación por mes y semana (monitorías y registro del auxiliar)

El plan de una monitora y el registro del auxiliar se recorren igual: primero se elige un mes y dentro aparecen sus semanas como bloques plegables, en vez de una lista con scroll interminable. Los componentes son compartidos (`apps/frontend/src/components/ui/`):

- **`MonthSelector`.** Tiene flechas de mes anterior y siguiente, y selectores de mes y año para saltar directo. El botón *Hoy* vuelve al mes actual, que es el que se muestra al entrar. En monitorías, el selector de año muestra los años donde el plan tiene semanas.
- **`WeekAccordion`.** Es el bloque de una semana. Empieza cerrado y en el encabezado muestra el número, el rango de fechas, cuántas actividades o tareas tiene y el total de horas. La semana en curso se resalta.
- **`TaskFilters`.** Es el buscador de texto, que espera 350 ms después de la última tecla, más un rango de fechas limitado al mes elegido y el botón *Limpiar*. Cuando hay una búsqueda, solo aparecen las semanas con resultados y se abren solas.
- **`utils/weeks.ts`.** Parte un mes en semanas de lunes a domingo, recortadas a los días de ese mes, y da formato a los rangos de fechas.

**Registro del auxiliar.** El frontend pide el mes completo en una sola página (`pageSize=31`, el máximo que acepta el backend). Por eso ya no hay botones de página. La búsqueda por texto y el rango de fechas los sigue resolviendo el backend en `GET /auxiliary/me/days` y `GET /auxiliary/:id/days`, con las mismas reglas de nodo y de permisos. En el frontend, los días se agrupan por semana del calendario. El resumen del mes y el reporte mensual no cambian.

**Plan de la monitora.** El plan llega completo en una sola petición, así que el filtro por mes y la búsqueda se hacen en el navegador, sin peticiones nuevas. Las tareas no tienen fecha propia y se ubican por las fechas de su semana:

- Cada semana se asigna al mes de su fecha de inicio, o al de su fecha de fin si no tiene inicio. Así, una semana que cruza dos meses cuenta una sola vez en el resumen mensual (semanas, tareas y horas).
- El filtro por fecha muestra las semanas cuyo rango se cruza con las fechas elegidas.
- La búsqueda por texto revisa la descripción de la tarea y la nota de autorización, sin distinguir mayúsculas ni tildes.
- Las semanas sin fechas se muestran aparte, al final de cada mes, bajo *Semanas sin fechas*. Se ocultan cuando hay un filtro por fecha.
- Si el mes elegido no tiene semanas, aparece un acceso directo al último mes que sí tenga.
- El resumen del plan arriba (horas acumuladas, semanas, tareas y vigencia), el tope de 12 h por semana, la exportación a Excel y el certificado siguen calculándose sobre todo el plan.

**Celular.** En pantallas pequeñas, el selector de mes ocupa todo el ancho, los filtros se apilan y los botones de editar y eliminar se ven siempre, porque en el teléfono no hay forma de pasar el mouse por encima.

**Descripción de los procesos.** En la lista, la descripción se corta en dos líneas con puntos suspensivos, y se puede ver completa al dejar el mouse encima o en el detalle. En el detalle se muestra entera, con sus saltos de línea y cortando las palabras largas, así que ya no aparece scroll horizontal.

## 5. Control de acceso

### 5.1 Matriz de permisos

| Rol | Usuarios | Inventarios | Planes de trabajo | Actividades | Procesos |
|---|---|---|---|---|---|
| Administrador | Total | Todos los nodos | Todos | Todas | Todos |
| Vicerrector de Extensión | — | Todos los nodos | Solo de enlaces, por nodo | Todas (autoriza) | — |
| Vicerrector Académico | — | — | Todas las facultades | — | — |
| Decano / Coordinador | — | — | Solo su facultad | — | — |
| Enlace (docente de nodo) | — | Solo su nodo | Solo el suyo | Solo las suyas | Solo los suyos |
| Docente | — | — | Solo el suyo | Solo las suyas | Solo los suyos |
| Monitor / Auxiliar | — | Su nodo, solo lectura | — | — | — |

Los decanos y coordinadores no tienen plan de trabajo propio; su función es revisar los de los docentes de su facultad.

El sistema aplica el principio de denegación por defecto: cualquier rol no contemplado explícitamente en la matriz recibe respuesta 403 en los módulos correspondientes.

### 5.2 Aplicación de la autorización

La autorización se implementa en dos capas con responsabilidades distintas:

**Backend (seguridad efectiva).** Guards de NestJS y filtrado en los servicios verifican el rol y el nodo del usuario en cada petición. Esta es la protección real: aunque un usuario construya la petición manualmente, el backend la rechaza.

**Frontend (experiencia de usuario).** El menú lateral, el panel principal y los formularios muestran únicamente las opciones que corresponden al rol. Esto no constituye seguridad —es claridad de interfaz.

---

## 6. Estrategia de calidad y seguridad

### 6.1 Revisión adversarial

El sistema se desarrolló con asistencia de agentes de IA, lo que multiplica el volumen de código producido y desplaza el desafío de la escritura hacia la verificación. Para gestionarlo se adoptó un esquema de revisión heterogénea, con revisores independientes que evalúan el código desde ángulos distintos.

Antes del despliegue a producción se ejecutó una revisión crítica sobre el conjunto de cambios acumulados. Esta revisión identificó cinco problemas bloqueantes que no habían sido detectados durante el desarrollo:

1. **Escalada de privilegios en el registro público.** El endpoint de registro aceptaba el campo `role`, permitiendo que cualquier persona se registrara como administrador.
2. **Auto-promoción vía actualización de perfil.** Un usuario autenticado podía modificar su propio rol enviando `role: admin` al endpoint de actualización.
3. **Fuga de aislamiento por nodo.** Un usuario con rol de nodo pero sin nodo asignado recibía datos agregados de todos los nodos en varios endpoints de inventario.
4. **Acceso horizontal entre nodos.** Los endpoints de detalle de ítem y de registro de movimientos no verificaban la pertenencia al nodo, permitiendo lectura y escritura sobre inventario ajeno conociendo el identificador.
5. **Migraciones con dependencias no satisfechas.** Los scripts de migración referenciaban tablas de catálogo que ninguna migración creaba, lo que habría hecho fallar el despliegue.

Los cinco se corrigieron y se verificaron adversarialmente antes de desplegar.

### 6.2 Suite de pruebas de seguridad

Se implementó una suite automatizada de 19 pruebas de integración que ejercitan el ciclo completo (autenticación, obtención de token, petición) contra una base de datos de prueba independiente.

Las pruebas cubren tres áreas:

**Escalada de privilegios** — Verifican que el registro público no permita elegir rol, que un usuario no pueda auto-promoverse ni auto-asignarse un nodo, y que solo el administrador cree usuarios.

**Aislamiento por nodo** — Verifican que un enlace solo vea el inventario de su nodo, que reciba 403 al solicitar ítems de otro nodo por identificador directo, que un usuario sin nodo asignado no reciba datos globales, y que no pueda registrar movimientos sobre unidades ajenas.

**Matriz de permisos** — Verifican que cada rol acceda únicamente a los módulos que le corresponden y que los filtros por facultad y por tipo de docente funcionen correctamente.

La suite se ejecuta con `npm run test:security` y actúa como red de seguridad ante regresiones: cualquier cambio futuro que reabra uno de estos huecos hace fallar una prueba.

Durante la escritura de las pruebas se detectó un defecto adicional en la corrección del punto 3 —una comparación con `null` que nunca se cumplía porque la función devolvía `undefined`—, lo que confirma el valor de verificar mediante pruebas en lugar de confiar en la inspección del código.

---

## 7. Despliegue

### 7.1 Flujo de trabajo con Git

El repositorio sigue un flujo de ramas:

- `main` — Versión estable desplegada en producción
- `develop` — Rama de integración donde convergen las funcionalidades
- `feature/*` — Una rama por funcionalidad o corrección

Cada fase de desarrollo se trabaja en su propia rama, se prueba en local, se fusiona a `develop`, y solo se lleva a `main` cuando el conjunto está verificado.

### 7.2 Procedimiento de despliegue

El orden es crítico: **la base de datos se migra antes que el código**. El código nuevo espera un esquema que debe existir previamente; el orden inverso provoca fallos.

1. Coordinar una ventana de mantenimiento con los usuarios activos
2. Desactivar el despliegue automático en Render y Vercel
3. Crear copias de respaldo de las tablas que serán modificadas
4. Ejecutar el script de migración consolidado en la base de datos de producción
5. Verificar los conteos de las tablas creadas y sembradas
6. Fusionar la rama a `main`
7. Reactivar o disparar el despliegue en Render y Vercel
8. Verificar en producción: autenticación, integridad de los datos existentes, carga de catálogos y aplicación de las restricciones de acceso

### 7.3 Migraciones

En desarrollo, TypeORM opera con `synchronize: true` y ajusta el esquema automáticamente. En producción `synchronize` está desactivado, por lo que el esquema se aplica ejecutando scripts SQL.

Todos los scripts son idempotentes: usan `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, bloques `DO $$` para tipos enumerados, e inserciones condicionadas para los datos semilla. Reejecutarlos no produce errores ni duplica información.

El archivo `ORDEN-MIGRACIONES.md` documenta la secuencia de ejecución y las dependencias entre scripts.

---

## 8. Lecciones y decisiones de diseño

**Los catálogos son tablas, no texto libre.** El diseño inicial almacenaba facultades, programas y municipios como cadenas de texto, lo que producía variantes del mismo valor y hacía imposible filtrar de forma confiable. Migrarlos a tablas de catálogo con claves foráneas fue una corrección arquitectónica necesaria.

**Los procesos y las actividades son dominios distintos.** Inicialmente las bitácoras colgaban de las solicitudes de actividad, lo que impedía documentar procesos que no requieren recursos y fragmentaba la trazabilidad de un curso en múltiples actividades independientes. Separarlos —introduciendo el proceso como contenedor y vinculando las actividades a sesiones específicas— resolvió ambos problemas.

**La mayoría de los defectos de filtrado eran defectos de datos.** Varios problemas persistentes de visibilidad por nodo tenían su origen en registros con `nodo_id` nulo, no en la lógica de filtrado. Diagnosticar los datos antes de modificar el código ahorra tiempo considerable.

**El token debe regenerarse tras cambios de asignación.** Como el nodo y el rol viajan en el JWT, modificar esos valores en la base de datos no surte efecto hasta que el usuario inicia sesión nuevamente.

**La revisión propia no detecta escaladas de privilegios.** Los dos defectos más graves del sistema sobrevivieron a múltiples revisiones durante el desarrollo y solo aparecieron cuando un revisor independiente examinó el conjunto de cambios con la instrucción explícita de buscar fallos.

---

## 9. Trabajo futuro

- Incorporación de componentes de inteligencia artificial para la generación asistida de reportes y bitácoras, el seguimiento de procesos formativos y la consolidación de planes de trabajo
- Ampliación de la cobertura de pruebas más allá del perímetro de seguridad
- Almacenamiento gestionado de evidencias fotográficas, actualmente registradas mediante enlace externo
- Depuración de tablas residuales de versiones anteriores del esquema
- Documentación de usuario final diferenciada por rol
