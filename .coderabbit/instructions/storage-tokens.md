---
id: storage-tokens
name: Storage privado, enlaces y tokens
paths:
  - "src/**"
  - "supabase/**"
  - "api/**"
---

- Los buckets con documentos de clientes deben ser privados, con políticas de Storage por cliente. Señala `getPublicUrl` sobre buckets privados o buckets creados como públicos.
- Los enlaces de acceso deben ser URLs firmadas de vida corta o tokens de un solo uso con caducidad, ligados al cliente, y revocables.
- Ningún token de acceso, enlace mágico, código de invitación o JWT debe ir en query strings que lleguen a Analytics, logs, `Referer` o al historial: señala su envío a herramientas de analítica (page views con la URL completa) y su registro en consola.
- Los formularios deben validar en el servidor (RLS, restricciones o función) además de en el cliente, y no deben filtrar si un correo o cliente existe.
