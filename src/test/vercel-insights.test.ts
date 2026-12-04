import { describe, expect, it } from "vitest";
import mainSource from "@/main.tsx?raw";
import appSource from "@/App.tsx?raw";
import { analyticsBeforeSend, PUBLIC_PATHS, redactInsightsUrl, speedInsightsBeforeSend } from "@/lib/vercelInsights";

// Política de privacidad de Vercel Web Analytics y Speed Insights: las dos librerías envían la URL de cada vista, y
// src/lib/vercelInsights.ts decide qué sale. Todos los valores de abajo son de PRUEBA.

const ORIGIN = "https://multistack.test";
const UUID = "3f2b8c1e-9d4a-4e6b-8a57-1c0d2e3f4a5b";
const OTHER_UUID = "a1b2c3d4-e5f6-4789-abcd-ef0123456789";

/** Lo que nunca puede aparecer en una salida: secretos, click-ids, campañas, el paquete y los identificadores. */
const FORBIDDEN = [/SECRET/i, /access_token/i, /gclid/i, /utm_/i, /paquete/i, UUID, OTHER_UUID, /abc123/i, /[?#]/];
const leaks = (output: string): boolean => FORBIDDEN.some((forbidden) => (typeof forbidden === "string" ? output.includes(forbidden) : forbidden.test(output)));

/** Rutas que no se envían de ninguna manera, con consulta o fragmento secretos. */
const EXCLUDED = [
  "/client/abc123",
  "/client/abc/",
  "/client/abc123?gclid=x",
  "/auth/callback?code=SECRET",
  "/auth/reset-password#access_token=x",
  "/auth/update-password#access_token=SECRET&type=recovery",
  "/reset-password?code=SECRET",
  "/update-password#access_token=x",
  "/solicitudes/brief/abc123",
];

/** Rutas públicas o del panel: salen, saneadas. [entrada, salida] */
const SANITIZED: Array<[string, string]> = [
  ["/", "/"],
  ["/?gclid=x&utm_source=y#planes", "/"],
  ["/planes?paquete=combo-emprendedor", "/planes"],
  ["/contacto?paquete=combo-emprendedor&utm_campaign=z#form", "/contacto"],
  ["/paginas-web?gclid=Cj0KCQiAPRUEBA", "/paginas-web"],
  ["/politica-de-privacidad", "/politica-de-privacidad"],
  ["/login?paquete=combo-emprendedor", "/login"],
  [`/dashboard/project/${UUID}`, "/dashboard/project/[id]"],
  [`/dashboard/project/${UUID}?tab=tickets#x`, "/dashboard/project/[id]"],
  [`/dashboard/cotizaciones/${UUID}`, "/dashboard/cotizaciones/[id]"],
  ["/dashboard/cotizaciones/catalogo", "/dashboard/cotizaciones/catalogo"],
  ["/dashboard/cotizaciones", "/dashboard/cotizaciones"],
  ["/dashboard/proyectos", "/dashboard/proyectos"],
  ["/solicitudes", "/solicitudes"],
];

describe("redactInsightsUrl · rutas excluidas", () => {
  it.each(EXCLUDED)("%s no se envía (null), en ruta y en URL absoluta", (path) => {
    expect(redactInsightsUrl(path)).toBeNull();
    expect(redactInsightsUrl(`${ORIGIN}${path}`)).toBeNull();
  });

  it.each([
    ["mayúsculas (el router no las distingue)", "/CLIENT/abc123"],
    ["mayúsculas en auth", `/Auth/Callback?code=SECRET`],
    ["segmento codificado", "/%63lient/abc123"],
    ["barra doble en una URL absoluta", `${ORIGIN}//client/abc123`],
    ["punto y salto de directorio", "/planes/../client/abc123"],
    ["codificación inválida (falla cerrado)", "/%E0%A4%A/abc123"],
  ])("%s: tampoco se envía", (_case, url) => {
    expect(redactInsightsUrl(url)).toBeNull();
  });

  it.each(["javascript:alert(1)", "data:text/plain,SECRET", "ftp://multistack.test/planes"])(
    "una entrada que no es una URL http(s) (%j) no se envía",
    (url) => {
      expect(redactInsightsUrl(url)).toBeNull();
    },
  );

  it("una entrada que no es texto no se envía", () => {
    expect(redactInsightsUrl(undefined as unknown as string)).toBeNull();
    expect(redactInsightsUrl(null as unknown as string)).toBeNull();
  });
});

describe("redactInsightsUrl · el resto sale sin consulta ni fragmento", () => {
  it.each(SANITIZED)("%s → %s", (input, expected) => {
    expect(redactInsightsUrl(input)).toBe(expected);
  });

  it.each(SANITIZED)("%s en URL absoluta conserva el origen y la misma salida", (input, expected) => {
    expect(redactInsightsUrl(`${ORIGIN}${input}`)).toBe(`${ORIGIN}${expected}`);
  });

  it("ninguna salida contiene secretos, click-ids, campañas, el paquete ni un UUID", () => {
    const inputs = [
      ...SANITIZED.map(([input]) => input),
      `/dashboard/project/${OTHER_UUID}/tickets?code=SECRET`,
      `/dashboard/cotizaciones/${OTHER_UUID}#access_token=x`,
    ];
    for (const input of inputs) {
      for (const url of [input, `${ORIGIN}${input}`]) {
        const out = redactInsightsUrl(url);
        expect(out, url).not.toBeNull();
        expect(leaks(out as string), `${url} → ${out}`).toBe(false);
      }
    }
  });

  it("lo que cuelga de un identificador del panel tampoco sale", () => {
    expect(redactInsightsUrl(`/dashboard/project/${UUID}/tickets/${OTHER_UUID}`)).toBe("/dashboard/project/[id]");
    expect(redactInsightsUrl(`/dashboard/cotizaciones/${UUID}/versiones`)).toBe("/dashboard/cotizaciones/[id]");
    expect(redactInsightsUrl("/DASHBOARD/Project/" + UUID)).toBe("/dashboard/project/[id]");
  });

  it("una URL con credenciales y puerto sale sin las credenciales", () => {
    expect(redactInsightsUrl("https://user:pass@multistack.test:8443/planes?x=1")).toBe("https://multistack.test:8443/planes");
  });
});

// Control negativo: la comprobación de fugas distingue lo sucio de lo limpio. Sin esto, «no contiene SECRET» pasaría
// aunque la función devolviera cualquier cosa vacía, o aunque la lista de prohibidos estuviera mal escrita.
describe("control negativo", () => {
  const RAW = [
    "/auth/callback?code=SECRET",
    "/?gclid=x&utm_source=y#planes",
    "/planes?paquete=combo-emprendedor",
    `/dashboard/project/${UUID}`,
    "/client/abc123",
  ];

  it.each(RAW)("la URL sin filtrar %s sí se detecta como fuga", (raw) => {
    expect(leaks(raw)).toBe(true);
  });

  it("una implementación ingenua (solo quita el fragmento) sí fugaría la consulta, y la comprobación lo vería", () => {
    const naive = (url: string): string => url.split("#")[0];
    expect(leaks(naive("/auth/callback?code=SECRET"))).toBe(true);
    expect(leaks(naive("/planes?paquete=combo-emprendedor"))).toBe(true);
    expect(leaks(naive(`/dashboard/project/${UUID}`))).toBe(true);
  });

  it("no todo es null: las rutas públicas sí se envían", () => {
    for (const path of ["/", "/planes", "/servicios", "/contacto", "/paginas-web", "/login", "/signup"]) {
      expect(redactInsightsUrl(path), path).toBe(path);
    }
  });
});

describe("analyticsBeforeSend (@vercel/analytics)", () => {
  it.each(EXCLUDED)("%s: devuelve null", (path) => {
    expect(analyticsBeforeSend({ type: "pageview", url: `${ORIGIN}${path}` })).toBeNull();
    expect(analyticsBeforeSend({ type: "event", url: `${ORIGIN}${path}` })).toBeNull();
  });

  it.each(SANITIZED)("%s: el evento sale con la URL saneada y el mismo tipo", (input, expected) => {
    expect(analyticsBeforeSend({ type: "pageview", url: `${ORIGIN}${input}` })).toEqual({
      type: "pageview",
      url: `${ORIGIN}${expected}`,
    });
    expect(analyticsBeforeSend({ type: "event", url: `${ORIGIN}${input}` })).toEqual({ type: "event", url: `${ORIGIN}${expected}` });
  });

  it("no modifica el evento recibido", () => {
    const event = { type: "pageview" as const, url: `${ORIGIN}/planes?paquete=combo-emprendedor` };
    analyticsBeforeSend(event);
    expect(event.url).toBe(`${ORIGIN}/planes?paquete=combo-emprendedor`);
  });
});

describe("speedInsightsBeforeSend (@vercel/speed-insights)", () => {
  it.each(EXCLUDED)("%s: devuelve null", (path) => {
    expect(speedInsightsBeforeSend({ type: "vital", url: `${ORIGIN}${path}` })).toBeNull();
  });

  it.each(SANITIZED)("%s: el evento sale con la URL saneada", (input, expected) => {
    expect(speedInsightsBeforeSend({ type: "vital", url: `${ORIGIN}${input}` })).toEqual({
      type: "vital",
      url: `${ORIGIN}${expected}`,
    });
  });

  it("sanea también `route` si el evento la trae, y no la inventa si no", () => {
    expect(speedInsightsBeforeSend({ type: "vital", url: `${ORIGIN}/planes`, route: `/dashboard/project/${UUID}?x=1` })).toEqual({
      type: "vital",
      url: `${ORIGIN}/planes`,
      route: "/dashboard/project/[id]",
    });
    expect(speedInsightsBeforeSend({ type: "vital", url: `${ORIGIN}/planes` })).toEqual({ type: "vital", url: `${ORIGIN}/planes` });
  });

  it("una `route` excluida descarta el evento aunque la URL fuera pública", () => {
    expect(speedInsightsBeforeSend({ type: "vital", url: `${ORIGIN}/planes`, route: "/client/abc123" })).toBeNull();
  });
});

// El filtro solo protege si de verdad está conectado: guardas sobre el texto de los dos puntos de montaje.
describe("conexión del filtro", () => {
  const main = mainSource.replace(/\r\n/g, "\n");
  const app = appSource.replace(/\r\n/g, "\n");

  it("main.tsx inicia Analytics con el beforeSend del módulo, y nunca sin filtro", () => {
    expect(main).toMatch(/import \{ analyticsBeforeSend \} from "@\/lib\/vercelInsights";/);
    expect(main.match(/\binject\(/g)).toHaveLength(1);
    expect(main).toMatch(/\binject\(\{ beforeSend: analyticsBeforeSend \}\);/);
  });

  it("App.tsx monta <SpeedInsights /> una sola vez, con el beforeSend del módulo y fuera de <Routes>", () => {
    expect(app).toMatch(/import \{ SpeedInsights \} from "@vercel\/speed-insights\/react";/);
    expect(app).toMatch(/import \{ speedInsightsBeforeSend \} from "@\/lib\/vercelInsights";/);
    expect(app.match(/<SpeedInsights\b/g)).toHaveLength(1);
    expect(app).toMatch(/<SpeedInsights beforeSend=\{speedInsightsBeforeSend\} \/>/);
    expect(app.indexOf("<SpeedInsights")).toBeLessThan(app.indexOf("<Routes>"));
  });
});

// Una ruta que la aplicación no tiene cae en la página 404 y puede llevar cualquier cosa en el camino: no se envía.
describe("redactInsightsUrl · rutas que la aplicación no tiene", () => {
  it.each([
    "/clientes/abc123",
    "/abc123",
    "/c/SECRET",
    "/portal/SECRET?x=1",
    "/dashboard/project",
    "/dashboard/otra/SECRET",
    "/planes/SECRET",
    "/solicitudes/SECRET",
    "/login/SECRET",
  ])("%s no se envía (null), en ruta y en URL absoluta", (path) => {
    expect(redactInsightsUrl(path)).toBeNull();
    expect(redactInsightsUrl(`${ORIGIN}${path}`)).toBeNull();
  });

  it("una ruta pública escrita de otra manera (mayúsculas, barras de más) sale en su forma canónica", () => {
    expect(redactInsightsUrl("/Planes/")).toBe("/planes");
    expect(redactInsightsUrl("/planes//")).toBe("/planes");
    expect(redactInsightsUrl(`${ORIGIN}/DASHBOARD/Tickets?x=1`)).toBe(`${ORIGIN}/dashboard/tickets`);
  });
});

// Cada <Route> de App.tsx tiene que estar clasificada a propósito: medida tal cual (PUBLIC_PATHS), medida por su patrón
// (las que tienen un parámetro) o excluida (aquí abajo, con el motivo). Una ruta nueva sin clasificar hace fallar esto.
describe("cada ruta de App.tsx está clasificada", () => {
  const app = appSource.replace(/\r\n/g, "\n");
  const routes = [...app.matchAll(/<Route\b[^>]*?\spath="([^"]+)"/g)].map((match) => match[1]);
  /** Rutas sin parámetros que no se envían nunca, y por qué. */
  const EXCLUDED_STATIC: Record<string, string> = {
    "/auth/callback": "lleva el código del enlace de correo (?code=) o la sesión en el fragmento",
    "/auth/reset-password": "flujo de recuperación de la contraseña",
    "/auth/update-password": "llega con el token de recuperación en el fragmento",
  };

  it("App.tsx se leyó (hay rutas que comprobar)", () => {
    expect(routes.length).toBeGreaterThan(15);
  });

  it("cada ruta sin parámetros es pública o está excluida con su motivo, y ninguna está en las dos", () => {
    for (const path of routes.filter((route) => !route.includes(":") && route !== "*")) {
      const pub = PUBLIC_PATHS.has(path);
      const excluded = path in EXCLUDED_STATIC;
      expect(pub !== excluded, `${path}: pública=${pub}, excluida=${excluded}`).toBe(true);
      expect(redactInsightsUrl(path), path).toBe(pub ? path : null);
    }
  });

  it("PUBLIC_PATHS no nombra rutas que la aplicación no tiene", () => {
    for (const path of PUBLIC_PATHS) expect(routes, path).toContain(path);
  });

  it("cada ruta con parámetros se envía por su patrón o no se envía, nunca con el valor", () => {
    const dynamic = routes.filter((route) => route.includes(":"));
    expect(dynamic.length).toBeGreaterThan(0);
    for (const route of dynamic) {
      const value = "VALOR-DE-PRUEBA-7f3a9c";
      const out = redactInsightsUrl(route.replace(/:[A-Za-z]+/g, value));
      expect(out === null || !out.includes(value), `${route} → ${out}`).toBe(true);
    }
  });
});

// Barrido: valores aleatorios en cada parámetro de cada ruta, en la consulta y en el fragmento, por las dos funciones que
// reciben las librerías. Ninguno puede aparecer en lo que sale.
describe("barrido con tokens aleatorios", () => {
  const app = appSource.replace(/\r\n/g, "\n");
  const routes = [...app.matchAll(/<Route\b[^>]*?\spath="([^"]+)"/g)].map((match) => match[1]).filter((route) => route !== "*");
  /** La URL que saldría, o null si la librería descarta el evento (null o false). */
  const urlOf = (event: { url: string } | null | false | undefined): string | null => (event ? event.url : null);
  const randomToken = (): string => {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    return Array.from(bytes, (byte) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[byte % 64]).join("");
  };

  const ROUNDS = 50;
  it(`${ROUNDS} rondas sobre todas las rutas, rutas inventadas, consulta y fragmento: ningún token sale`, () => {
    let sent = 0;
    for (let round = 0; round < ROUNDS; round += 1) {
      const token = randomToken();
      const paths = [
        ...routes.map((route) => route.replace(/:[A-Za-z]+/g, token)),
        `/${token}`,
        `/clientes/${token}`,
        `/dashboard/project/${token}/${token}`,
      ];
      for (const path of paths) {
        const suffix = `?code=${token}&token=${token}&gclid=${token}#access_token=${token}&refresh_token=${token}`;
        for (const url of [`${path}${suffix}`, `${ORIGIN}${path}${suffix}`]) {
          const outputs = [
            redactInsightsUrl(url),
            urlOf(analyticsBeforeSend({ type: "pageview", url })),
            urlOf(speedInsightsBeforeSend({ type: "vital", url, route: path })),
          ];
          for (const out of outputs) {
            if (out === null) continue;
            sent += 1;
            expect(out.toLowerCase().includes(token.toLowerCase()), `${url} → ${out}`).toBe(false);
            expect(out, url).not.toMatch(/[?#]/);
          }
        }
      }
    }
    // Control: el barrido no pasa porque todo sea null; las rutas públicas sí se enviaron.
    expect(sent).toBeGreaterThan(ROUNDS * PUBLIC_PATHS.size);
  }, 30_000);
});
