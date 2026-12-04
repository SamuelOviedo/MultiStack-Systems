---
id: rls-en-tablas-nuevas
name: RLS en tablas nuevas
paths:
  - "supabase/migrations/**"
mode: warning
report: platform
---

Pasa si cada `CREATE TABLE` del esquema expuesto que añade este PR habilita RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`), define al menos una política en la misma migración y ninguna de sus políticas permisivas para usuarios no administradores (`anon`, `authenticated` o `public`) usa `USING (true)` o `WITH CHECK (true)`. Falla si alguna tabla nueva queda sin RLS, sin políticas o con una de esas políticas, aunque tenga otras filtradas: PostgreSQL combina las políticas permisivas con OR, así que una sola abre todas las filas. Pasa también si el PR no crea tablas.
