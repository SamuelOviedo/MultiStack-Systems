---
id: supabase-rls-auth
name: Supabase RLS y autorización
paths:
  - "supabase/**"
  - "src/**"
---

- Toda tabla nueva o modificada en el esquema expuesto debe tener RLS habilitada y políticas explícitas para SELECT, INSERT, UPDATE y DELETE. Señala tablas sin RLS, políticas con `USING (true)`, o `WITH CHECK` ausente en INSERT/UPDATE.
- El aislamiento por cliente debe comprobarse en la base de datos (políticas que filtran por el cliente o la organización del usuario autenticado), nunca solo en el frontend.
- Separa los roles administrador, colaborador y cliente. Un colaborador no debe leer ni escribir datos de clientes que no tiene asignados; un cliente solo ve lo suyo. Señala cualquier comprobación de rol basada en datos que el usuario pueda editar (por ejemplo `user_metadata`) en lugar de `app_metadata`, una tabla de roles protegida o claims verificados.
- Funciones `SECURITY DEFINER`: exige `SET search_path` fijo, comprobación de rol dentro de la función y `REVOKE` de `EXECUTE` a `anon`/`public` cuando no sean públicas.
- La clave `service_role` y cualquier secreto nunca deben aparecer en código del cliente, variables `VITE_*` ni en el bundle.
- Las vistas deben usar `security_invoker = true` o no exponer datos de otros clientes.
