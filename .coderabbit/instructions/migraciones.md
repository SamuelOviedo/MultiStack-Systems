---
id: migraciones
name: Migraciones de base de datos
paths:
  - "supabase/migrations/**"
  - "supabase/seed*.sql"
---

- Las migraciones aplicadas no se editan: un cambio va en una migración nueva.
- Señala `DROP`, `TRUNCATE`, `DELETE` sin filtro, cambios de tipo o `NOT NULL` sin valor por defecto sobre tablas con datos, y renombrados que rompen el código desplegado. Pide un plan de despliegue compatible hacia atrás (expandir y luego contraer).
- Toda tabla nueva necesita RLS en la misma migración; no aceptes "se añadirá después".
- Revisa índices para las columnas usadas en políticas RLS y en filtros por cliente.
- Cotizaciones y datos comerciales: comprueba restricciones (`CHECK`, claves foráneas, unicidad) que impidan montos negativos, estados imposibles o cotizaciones huérfanas.
