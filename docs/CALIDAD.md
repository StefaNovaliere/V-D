# Revisión de calidad — Cuentas de la familia

Revisión hecha el 16/12/2026 sobre la rama `main`, versión 0.1.0. El objetivo es ver
qué se cumple y qué no según los criterios de las materias de la carrera:

- **Análisis de Sistemas de Información:** requerimientos.
- **Diseño de Sistemas de Información:** modelos y arquitectura.
- **Ingeniería y Calidad de Software:** calidad del producto según ISO/IEC 25010 y
  calidad del proceso (pruebas, configuración, métricas).

Cada punto dice **qué se midió y cómo**, para que se pueda repetir.

Referencias: ✅ cumple · 🟡 cumple a medias · ❌ falta.

## Resumen

| Área | Estado | En una línea |
|---|---|---|
| Requerimientos (ASI) | 🟡 | Se relevaron y se cumplieron, pero no hay un documento formal ni una matriz de trazabilidad |
| Diseño y arquitectura (DSI) | 🟡 | La arquitectura está bien separada en capas, pero no está dibujada: no hay DER, UML ni decisiones de diseño escritas |
| Producto (ISO/IEC 25010) | ✅/🟡 | Funcionalidad, rendimiento, accesibilidad y seguridad de datos andan bien; faltan cabeceras de seguridad, monitoreo y backups |
| Pruebas | 🟡 | Hay tests de la lógica y de la base, pero las pruebas de punta a punta no están en el repo y no hay integración continua |
| Proceso y configuración | 🟡 | Se usó Git con ramas y PRs, pero no hay revisión de código, versiones etiquetadas, CHANGELOG ni registro de defectos |

**Lo más fuerte:**
- la lógica de plata (cuotas, resúmenes, saldos, cheques) está aislada en funciones puras y probada;
- la seguridad de datos por hogar (RLS) tiene sus propias pruebas;
- la accesibilidad medida da 0 violaciones.

**Lo más débil:**
- casi todo lo que se probó a mano o con scripts quedó fuera del repositorio;
- no hay documentación de análisis y diseño que un docente o un auditor pueda revisar.

---

## 1. Requerimientos (Análisis de Sistemas)

| Criterio | Estado | Evidencia / qué falta |
|---|---|---|
| Relevamiento con el cliente | ✅ | Reunión con los clientes, presupuesto aprobado (81 h), preguntas de seguimiento por WhatsApp con respuestas |
| Especificación de requerimientos (ERS / IEEE 830 / 29148) | ❌ | Los requisitos están dispersos en la transcripción, el presupuesto y la conversación. No hay un documento con requisitos numerados (RF-01, RNF-01…) |
| Requisitos no funcionales explícitos | ❌ | Se cumplen en la práctica (celular, offline, varios usuarios, privacidad), pero no están escritos ni tienen un criterio medible |
| Casos de uso / historias de usuario | ❌ | No hay diagrama de casos de uso ni historias con criterios de aceptación |
| Trazabilidad requisito → diseño → prueba | ❌ | No hay matriz. Hoy no se puede mostrar qué prueba cubre "cuotas en resúmenes futuros" sin buscar a mano |
| Alcance y exclusiones | 🟡 | Se acordaron (sin gráficos, sin topes ni metas, camiones solo desde Mis Cargas), pero solo en la charla |
| Validación con el usuario | 🟡 | Hubo rondas de prueba simulando usuarios; falta una prueba de aceptación con los clientes, con un acta firmada |

## 2. Diseño (Diseño de Sistemas)

| Criterio | Estado | Evidencia / qué falta |
|---|---|---|
| Arquitectura en capas | ✅ | Pantallas (`src/pages`) → estado (`src/store/useStore.js`) → lógica pura (`src/lib/*.js`) → acceso a datos intercambiable (`src/lib/db/supabase.js` o `demo.js`). La regla de negocio no depende de React ni de la base |
| Misma regla en dos lados, verificada | ✅ | Los saldos se calculan en el navegador (`cuentas.js`) y en la base (`saldos_cuentas()` en SQL). Con los datos de prueba dieron lo mismo, cuenta por cuenta |
| Modelo de datos | 🟡 | Está bien normalizado, con claves compuestas por hogar, CHECKs y FKs en `supabase/*.sql`, pero no hay DER dibujado ni diccionario de datos |
| Diagramas UML (clases/componentes, secuencia, estados) | ❌ | Ninguno. Los más útiles serían el de estados del cheque (pendiente → cobrado/endosado/rechazado/anulado), la secuencia de sincronización con Mis Cargas y el de componentes |
| Decisiones de diseño documentadas (ADR) | ❌ | Decisiones como "una fila por cuota", "la plata de camiones mueve saldos pero no el balance" o "plata en centavos" solo están en comentarios del código |
| Diseño de interfaz | 🟡 | Hay un estilo coherente ("planilla"), una revisión de UX con agente y criterios de los clientes; falta un documento de pautas o un prototipo navegable versionado |
| Integración con un sistema externo | ✅ | Contrato con Mis Cargas documentado en `docs/INTEGRACION_MIS_CARGAS.md` |

## 3. Calidad del producto — ISO/IEC 25010:2023

| Característica | Estado | Cómo se midió | Qué falta |
|---|---|---|---|
| **Adecuación funcional** | ✅ | Los requisitos de la reunión están implementados: 3 áreas, balance mensual, tarjetas con cuotas y Plan Z, cheques, cuentas, fijos, reparto, dólares, perfiles, búsqueda y edición | Prueba de aceptación formal con los clientes |
| **Eficiencia de desempeño** | ✅ | Lighthouse en celular emulado: **96/100**; primer contenido 0,8 s, LCP 2,3 s, sin saltos de diseño (CLS 0), 215 KiB | — |
| **Compatibilidad** | 🟡 | PWA instalable; probada en Chromium de escritorio y de celular | Probar en Safari/iPhone y en Firefox |
| **Capacidad de interacción** (usabilidad y accesibilidad) | ✅ | axe-core (WCAG 2.1 A/AA) en 9 pantallas: **0 violaciones**. Lighthouse accesibilidad: **100**. Pendiente: los enlaces "Entró" y "Salió" del Resumen tienen un nombre accesible que no coincide con el texto visible (el lector de pantalla no lee el monto) | Corregir esos dos enlaces; prueba con usuarios reales (los clientes) |
| **Fiabilidad** | 🟡 | Las operaciones críticas fallan sin dejar nada a medias (cheque + movimiento, fijo + pago). Los scripts de datos van en transacción. Hay un reintento si vence la sesión | No hay copia de seguridad automática fuera de Supabase (el plan gratuito no restaura a un momento dado) ni monitoreo de errores en producción (por ejemplo, Sentry) |
| **Seguridad** | 🟡 | RLS en todas las tablas, con prueba propia (`supabase/tests/rls_test.sql`): un hogar no ve los datos de otro. No hay secretos en el repositorio (`.env` ignorado; revisado con grep). Las funciones `SECURITY DEFINER` fijan su `search_path` | Faltan cabeceras HTTP de seguridad (CSP, X-Frame-Options, Referrer-Policy) en `vercel.json`. `npm audit` marca 3 vulnerabilidades altas en `xlsx`: solo afectan al *leer* planillas y la app solo las *escribe*, pero conviene cambiar la librería. Falta un `robots.txt` que pida no indexar |
| **Mantenibilidad** | 🟡 | ESLint sin errores. La lógica tiene **93,7 % de líneas y 87 % de ramas** cubiertas por tests (`node --test --experimental-test-coverage`) | Esa cobertura es solo de `src/lib`: el store (1.219 líneas) y las pantallas no tienen tests. Archivos grandes: `useStore.js` (1.219 líneas) y `NuevoMovimiento.jsx` (838) conviene partirlos. Sin TypeScript ni JSDoc de tipos |
| **Flexibilidad** (portabilidad) | ✅ | Funciona sin backend (modo demo), con Supabase, en celular y en computadora; despliegue reproducible en Vercel | — |
| **Protección** (*safety*, nueva en 2023) | 🟡 | Confirmación antes de borrar; los movimientos borrados no se pueden recuperar | Algunas acciones no se pueden deshacer (cheque anulado o rechazado) y "Desconectar Mis Cargas" no pide confirmación |

## 4. Pruebas

| Nivel | Estado | Qué hay | Qué falta |
|---|---|---|---|
| Unitarias | ✅ | 27 tests en `src/lib/*.test.js`: cálculos, cuotas, resúmenes, saldos, cheques, formato de plata y fechas | Tests del store (las acciones: guardar movimiento, pagar fijo, cobrar cheque) |
| Base de datos | ✅ | 4 scripts en `supabase/tests/` (RLS, cuentas, mejoras, plata de camiones); cada uno termina en ROLLBACK e informa OK | Que se corran solos en CI |
| Integración (función de Mis Cargas) | 🟡 | Se probó con un arnés propio contra datos reales de ejemplo | El arnés no está en el repositorio |
| Punta a punta (E2E) | 🟡 | Muchos recorridos con Playwright: cargar, pagar, cobrar, borrar, camiones, perfiles, montos | Esos scripts quedaron fuera del repositorio. Hay que pasarlos a `tests/e2e` con `@playwright/test` |
| De usabilidad | 🟡 | Dos rondas de QA con agentes que hacían de usuarios nuevos y un revisor de UX | Sesión con los clientes reales |
| Plan y registro de pruebas | ❌ | — | Plan de pruebas (qué se prueba, cómo y con qué criterio) y registro de resultados por versión |
| Integración continua | ❌ | No hay `.github/workflows` | Un workflow que corra lint, tests, build y E2E en cada PR, y que bloquee el merge si falla |

## 5. Proceso y gestión de configuración

| Criterio | Estado | Evidencia / qué falta |
|---|---|---|
| Control de versiones | ✅ | Git, 67 commits con mensajes descriptivos, rama de trabajo y PRs hacia `main` |
| Revisión de código | ❌ | Los PRs se mergearon sin revisión ni checks. Con CI, al menos los checks automáticos harían de compuerta |
| Versionado del producto | ❌ | `package.json` dice 0.1.0 desde el inicio. Faltan versionado semántico, tags (`v1.0.0` para la entrega) y `CHANGELOG.md` |
| Registro de defectos | ❌ | Los bugs encontrados (el "65.000 → $65", el "Anotaron de más", el "Sueldo niñera" en el reparto) están en la conversación, no en *issues*. Sin registro no se pueden sacar métricas de defectos |
| Ambientes | 🟡 | Producción en Vercel y vistas previas por rama. La base es una sola: no hay base de prueba separada de la de los clientes |
| Documentación de operación | ✅ | `README.md`, `docs/PUESTA_EN_MARCHA.md` (paso a paso de Supabase, Vercel y avisos) y scripts de datos de prueba con su borrado |
| Estimación vs. real | 🟡 | El presupuesto estimó 81 h; no hay registro de horas reales para comparar |
| Privacidad de datos (Ley 25.326) | ❌ | La app guarda datos financieros personales. Falta un aviso de privacidad o acuerdo con los clientes: qué se guarda, dónde (Supabase, servidores en EE. UU.), quién accede y cómo se borra |

---

## Plan para cerrar lo que falta

Ordenado por lo que más se nota para lo que cuesta.

**Rápido (menos de 1 hora cada uno):**
1. Corregir los dos enlaces del Resumen (accesibilidad) y agregar `robots.txt`.
2. Cabeceras de seguridad en `vercel.json`.
3. Confirmación en "Desconectar Mis Cargas".
4. `CHANGELOG.md`, versión `1.0.0` y tag de la entrega.

**Medio (una tarde):**

5. **Integración continua** con GitHub Actions: lint, tests, build, tests de base (Postgres en el runner) y E2E.
6. Pasar los recorridos de Playwright al repositorio (`tests/e2e`).
7. Tests del store con la base de demostración.
8. Cambiar `xlsx` por una librería sin vulnerabilidades conocidas (por ejemplo `exceljs`).

**Documentación de análisis y diseño (para presentar):**

9. **ERS** con requisitos numerados, funcionales y no funcionales, sacados de la reunión.
10. **Casos de uso** (diagrama y los principales detallados) o historias con criterios de aceptación.
11. **Matriz de trazabilidad:** requisito → pantalla/función → prueba.
12. **DER** y diccionario de datos; diagrama de **estados del cheque**; **secuencia** de la sincronización con Mis Cargas; diagrama de **componentes**. En Mermaid, para que se vean en GitHub y se mantengan junto al código.
13. **Decisiones de diseño** (ADR) cortas para las cinco o seis decisiones que más pesan.
14. **Plan de pruebas** y acta de **prueba de aceptación** con los clientes.

**Operación:**

15. Monitoreo de errores (Sentry, plan gratuito).
16. Respaldo semanal de la base (exportación programada).
17. Aviso de privacidad para los clientes.

## Cómo se midió

```bash
npm test                                                   # 27 tests
node --test --experimental-test-coverage "src/**/*.test.js"  # cobertura de src/lib
npm run lint                                               # ESLint
npm audit --omit=dev                                       # dependencias
npx lighthouse http://localhost:4173/ --only-categories=performance,accessibility,best-practices,seo
# Accesibilidad: @axe-core/playwright con las reglas wcag2a, wcag2aa y wcag21aa en
# /, /nuevo, /movimientos, /area/camiones, /cuentas, /cheques, /vencimientos, /sueldos, /ajustes
```

Lighthouse dio rendimiento 96, accesibilidad 100, buenas prácticas 100 y SEO 91. El SEO
bajo por el `robots.txt`, y en una app privada no importa que no aparezca en buscadores.
