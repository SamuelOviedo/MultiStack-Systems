---
id: frontend-react
name: React, TypeScript, accesibilidad y rendimiento
paths:
  - "src/**"
exclude:
  - "**/*.test.*"
---

- TypeScript estricto: señala `any`, aserciones `as` que ocultan errores y respuestas de Supabase usadas sin comprobar `error`.
- Hooks: dependencias incompletas, efectos que provocan bucles de peticiones, suscripciones Realtime sin limpieza.
- Rutas protegidas: la comprobación de sesión y rol debe ocurrir antes de cargar datos; el frontend nunca es la única barrera.
- Accesibilidad con impacto real: controles sin nombre accesible, formularios sin etiquetas, foco perdido en diálogos, contraste insuficiente en estados de error.
- Rendimiento con impacto medible: peticiones N+1, listas grandes sin paginación, imágenes sin dimensiones, dependencias pesadas en el bundle inicial.
- XSS: `dangerouslySetInnerHTML` o Markdown sin sanear.
