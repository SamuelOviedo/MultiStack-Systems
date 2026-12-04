---
id: despliegue-ci
name: Vercel, CI y secretos
paths:
  - ".github/**"
  - "vercel.json"
  - "package.json"
  - "package-lock.json"
  - "vite.config.ts"
  - ".env.example"
  - "scripts/**"
---

- `vercel.json`: cabeceras de seguridad (CSP, `X-Frame-Options` o `frame-ancestors`, `Referrer-Policy`), rewrites que no expongan rutas internas y redirecciones abiertas.
- Las variables `VITE_*` terminan en el bundle público: solo pueden contener valores públicos.
- GitHub Actions: permisos mínimos (`permissions:`), acciones fijadas por SHA, sin `pull_request_target` con checkout del código del PR, sin secretos en logs.
- Dependencias: señala paquetes nuevos sin justificación, versiones con vulnerabilidades conocidas, scripts `postinstall` y cambios en el lockfile que no correspondan a `package.json`.
- No se deben eliminar ni relajar pruebas, umbrales, pasos de CI o reglas de ESLint/dependency-cruiser para que un PR pase.
