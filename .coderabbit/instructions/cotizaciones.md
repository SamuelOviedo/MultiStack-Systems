---
id: cotizaciones
name: Integridad comercial de cotizaciones
paths:
  - "src/**"
  - "supabase/**"
---

Aplica a todo código que crea, calcula, aprueba o muestra cotizaciones, precios, descuentos o estados comerciales.

- Los totales, impuestos y descuentos deben calcularse o validarse en el servidor; el cliente no debe poder fijar el precio final.
- Usa aritmética exacta para dinero (enteros en centavos o `numeric`), nunca `float` para sumar montos.
- Los cambios de estado (borrador, enviada, aprobada, rechazada) deben seguir transiciones válidas y registrar quién y cuándo.
- Una cotización aprobada no debe poder modificarse sin dejar rastro.
