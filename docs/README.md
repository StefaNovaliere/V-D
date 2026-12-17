# Documentación

## Análisis (requerimientos)

| Documento | Contenido |
|---|---|
| [ERS](analisis/ERS.md) | Especificación de requerimientos: alcance, usuarios, restricciones, 39 requerimientos funcionales y 11 no funcionales con criterio de aceptación |
| [Casos de uso](analisis/casos-de-uso.md) | Diagrama y 16 casos de uso con flujo principal y alternativos |
| [Trazabilidad](analisis/trazabilidad.md) | Requerimiento → caso de uso → código → prueba |

## Diseño

| Documento | Contenido |
|---|---|
| [Arquitectura](diseno/arquitectura.md) | Capas y componentes, despliegue, secuencias, estados y modelo de dominio |
| [Modelo de datos](diseno/modelo-de-datos.md) | DER, diccionario de datos, reglas de integridad, seguridad por fila y funciones de la base |
| [Decisiones de diseño](diseno/decisiones.md) | Registro de decisiones de arquitectura (ADR) |

## Calidad

| Documento | Contenido |
|---|---|
| [Revisión de calidad](CALIDAD.md) | Qué se cumple según ISO/IEC 25010 y las prácticas de proceso, cómo se midió y qué falta |

## Operación

| Documento | Contenido |
|---|---|
| [Puesta en marcha](PUESTA_EN_MARCHA.md) | Supabase, Vercel, avisos y Mis Cargas, paso a paso |
| [Integración con Mis Cargas](INTEGRACION_MIS_CARGAS.md) | Contrato de la API y cómo se sincroniza |
| [Datos de prueba](../supabase/pruebas/) | Cargar y borrar datos inventados en una cuenta real |
| [Contexto para retomar](CONTEXTO.md) | Qué es, qué decidieron los clientes, dónde está cada cosa y qué falta |

Los diagramas están en Mermaid: GitHub los dibuja solos y viven junto al código, así que se actualizan en el mismo commit que el cambio.
