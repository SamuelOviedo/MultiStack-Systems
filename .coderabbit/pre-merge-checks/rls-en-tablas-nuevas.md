---
id: rls-en-tablas-nuevas
name: RLS en tablas nuevas
paths:
  - "supabase/migrations/**"
mode: warning
report: platform
---

Pasa si cada `CREATE TABLE` del esquema expuesto que añade este PR habilita RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) y define al menos una política en la misma migración. Falla si alguna tabla nueva queda sin RLS o solo con políticas `USING (true)` para usuarios no administradores. Pasa también si el PR no crea tablas.
