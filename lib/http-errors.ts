import type { Lang } from "./i18n";
import { translations } from "./i18n";

const STATUS_REASONS_EN: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  408: "Request Timeout",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
  520: "Unknown error from the edge network",
  521: "Web server is down",
  522: "Connection timed out",
  523: "Origin is unreachable",
  524: "Origin timeout — the server took too long to respond",
  525: "SSL handshake failed",
  526: "Invalid SSL certificate",
};

const STATUS_REASONS_ES: Record<number, string> = {
  400: "Solicitud incorrecta",
  401: "No autorizado",
  403: "Prohibido",
  404: "No encontrado",
  408: "Tiempo de espera agotado",
  429: "Demasiadas solicitudes",
  500: "Error interno del servidor",
  502: "Puerta de enlace incorrecta",
  503: "Servicio no disponible",
  504: "Tiempo de espera de la puerta de enlace",
  520: "Error desconocido de la red perimetral",
  521: "El servidor web no responde",
  522: "Conexión agotada",
  523: "El servidor de origen no es accesible",
  524: "Tiempo de espera del origen — el servidor tardó demasiado",
  525: "Fallo en el handshake SSL",
  526: "Certificado SSL inválido",
};

export function httpStatusReason(status: number, lang: Lang): string {
  const map = lang === "es" ? STATUS_REASONS_ES : STATUS_REASONS_EN;
  return map[status] ?? (lang === "es" ? "Error desconocido" : "Unknown error");
}

export function formatHttpErrorMessage(
  prefix: string,
  status: number,
  lang: Lang,
  detail?: string | null
): string {
  const reason = detail?.trim() || httpStatusReason(status, lang);
  return `${prefix}: ${status} (${reason})`;
}

async function readErrorDetail(res: Response): Promise<string | null> {
  try {
    const body = (await res.clone().json()) as { error?: string; message?: string };
    return body.error ?? body.message ?? null;
  } catch {
    return null;
  }
}

export async function getSearchErrorMessage(res: Response, lang: Lang): Promise<string> {
  const detail = await readErrorDetail(res);
  const prefix = translations[lang].searchFailedPrefix;
  return formatHttpErrorMessage(prefix, res.status, lang, detail);
}

export async function getHttpErrorMessage(
  res: Response,
  lang: Lang,
  prefix: string
): Promise<string> {
  const detail = await readErrorDetail(res);
  return formatHttpErrorMessage(prefix, res.status, lang, detail);
}
