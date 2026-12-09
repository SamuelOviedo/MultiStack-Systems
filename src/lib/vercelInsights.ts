import type { BeforeSend as AnalyticsBeforeSend } from "@vercel/analytics";
import type { BeforeSendMiddleware as SpeedInsightsBeforeSend } from "@vercel/speed-insights";

// Política de privacidad de Vercel Web Analytics y Speed Insights. Las dos librerías leen location.href y envían a
// Vercel la URL de cada vista. Aquí se decide qué sale: este módulo es el único que la define, y main.tsx
// (inject) y App.tsx (<SpeedInsights />) la reciben por beforeSend. Nada de lo que aparece en una URL privada debe salir
// del sitio: el token del portal (/client/:token), los códigos del enlace de correo (/auth/callback?code=…), los
// tokens de recuperación (/auth/*#access_token=…) ni los identificadores internos del panel.
//
// Reglas:
//  1. Rutas excluidas: no se envía nada (se devuelve null y la librería descarta el evento).
//  2. Las demás salen sin consulta ni fragmento: ni gclid, ni utm_*, ni ?paquete=…, ni códigos.
//  3. Las rutas del panel con un identificador en el camino se reducen a su patrón (/dashboard/project/[id]).
//  4. Solo salen las rutas que la aplicación tiene (PUBLIC_PATHS y los patrones del punto 3). Una ruta que no existe
//     (la página 404: «/clientes/<token>», «/<token>», un enlace mal copiado) no se envía: podría llevar cualquier cosa.
//  5. Si la URL no se puede interpretar, no se envía (falla cerrado).

/** Origen de apoyo solo para interpretar rutas relativas; nunca se devuelve. */
const PARSE_BASE = "https://insights.invalid";
/** Esquema («https:») o URL relativa al protocolo («//host/…»): la URL trae su propio origen. */
const HAS_ORIGIN = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/** Primer segmento que excluye la ruta entera, a cualquier profundidad (portal, enlaces de correo, recuperación). */
const EXCLUDED_ROOTS = new Set(["client", "auth", "reset-password", "update-password"]);

/**
 * Las rutas sin parámetros de App.tsx, en la forma en que se envían. Una ruta nueva no se mide hasta que se añade aquí
 * (o a un patrón): la prueba «cada ruta de App.tsx está clasificada» falla si alguien la olvida.
 */
export const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  "/",
  "/planes",
  "/servicios",
  "/contacto",
  "/paginas-web",
  "/login",
  "/signup",
  "/politica-de-privacidad",
  "/terminos-del-servicio",
  "/dashboard",
  "/dashboard/proyectos",
  "/dashboard/tickets",
  "/dashboard/cotizaciones",
  "/dashboard/cotizaciones/catalogo",
  "/solicitudes",
]);

/** Un segmento tal como lo compara el router: decodificado y sin distinguir mayúsculas. null si la codificación es inválida. */
function normalizeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment).toLowerCase();
  } catch {
    return null;
  }
}

/**
 * La URL (absoluta o ruta) que puede enviarse a Vercel, o null si esa vista no debe enviarse.
 * Conserva el origen si la entrada lo traía; quita siempre consulta y fragmento.
 */
export function redactInsightsUrl(url: string): string | null {
  if (typeof url !== "string") return null;
  let parsed: URL;
  try {
    parsed = new URL(url, PARSE_BASE);
  } catch {
    return null;
  }
  const absolute = HAS_ORIGIN.test(url.trim());
  if (absolute && parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const origin = absolute ? parsed.origin : "";

  // React Router compara sin distinguir mayúsculas, decodificado y sin segmentos vacíos («//client/x» es /client/x).
  const segments = parsed.pathname.split("/").filter(Boolean).map(normalizeSegment);
  if (segments.includes(null)) return null;
  const [root, second, third] = segments;

  if (EXCLUDED_ROOTS.has(root)) return null;
  if (root === "solicitudes" && second === "brief") return null; // /solicitudes/brief/:token (ruta futura)

  // Rutas del panel con un UUID: se envía el patrón, nunca el identificador (ni lo que cuelgue de él).
  if (root === "dashboard" && second === "project" && third !== undefined) return `${origin}/dashboard/project/[id]`;
  if (root === "dashboard" && second === "cotizaciones" && third !== undefined && third !== "catalogo") {
    return `${origin}/dashboard/cotizaciones/[id]`;
  }

  // Solo las rutas que existen, escritas como las compara el router (minúsculas, sin barras sobrantes).
  const path = `/${segments.join("/")}`;
  return PUBLIC_PATHS.has(path) ? `${origin}${path}` : null;
}

/** beforeSend de @vercel/analytics: descarta las rutas excluidas y sanea la URL del resto. */
export const analyticsBeforeSend: AnalyticsBeforeSend = (event) => {
  const url = redactInsightsUrl(event.url);
  return url === null ? null : { ...event, url };
};

/** beforeSend de @vercel/speed-insights: lo mismo, y sanea también `route` si el evento la trae. */
export const speedInsightsBeforeSend: SpeedInsightsBeforeSend = (event) => {
  const url = redactInsightsUrl(event.url);
  if (url === null) return null;
  if (event.route === undefined) return { ...event, url };
  const route = redactInsightsUrl(event.route);
  return route === null ? null : { ...event, url, route };
};
