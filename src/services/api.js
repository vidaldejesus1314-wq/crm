import { APPS_SCRIPT_URL } from "../config.js";
import {
  calculateSubscriptionStatus,
  getTodayISO,
  normalizeVenezuelanPhone,
  parseAmountBs,
} from "../utils/formatters.js";

/**
 * Limpia la URL de Apps Script por si contiene corchetes o espacios accidentales
 */
function getCleanEndpointUrl() {
  return String(APPS_SCRIPT_URL || "")
    .trim()
    .replace(/^\[|\]$/g, "");
}

/**
 * Busca el valor de una propiedad en un objeto ignorando mayúsculas, espacios o guiones bajos
 */
function pickField(obj, candidateKeys, fallback = "") {
  if (!obj || typeof obj !== "object") return fallback;

  for (const key of candidateKeys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== "") {
      return obj[key];
    }
  }

  const normalizedMap = {};
  for (const [k, v] of Object.entries(obj)) {
    const normK = k
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[\s_-]+/g, "_");
    normalizedMap[normK] = v;
  }

  for (const key of candidateKeys) {
    const normKey = key.toLowerCase().replace(/[\s_-]+/g, "_");
    if (
      normalizedMap[normKey] !== undefined &&
      normalizedMap[normKey] !== null &&
      normalizedMap[normKey] !== ""
    ) {
      return normalizedMap[normKey];
    }
  }

  return fallback;
}

/**
 * Normaliza un registro crudo de Google Apps Script al modelo interno de NOVASTREAM Control
 */
export function normalizeSubscriptionRecord(raw, index = 0) {
  const id = String(
    pickField(raw, ["id", "id_venta", "uuid", "row_id", "codigo"], `row-${index}`)
  ).trim();

  const cliente = String(
    pickField(raw, ["cliente", "nombre", "nombre_cliente", "client"], "")
  ).trim();

  const rawPhone = String(
    pickField(raw, ["whatsapp", "telefono", "celular", "phone"], "")
  ).trim();
  const whatsapp = normalizeVenezuelanPhone(rawPhone);

  const servicio = String(
    pickField(raw, ["servicio", "plan", "producto", "detalle"], "")
  ).trim();

  const cuenta_asignada = String(
    pickField(
      raw,
      ["cuenta_asignada", "cuenta", "perfil", "correo", "credenciales", "email"],
      ""
    )
  ).trim();

  const fechaInicioRaw = pickField(
    raw,
    ["fecha_inicio", "nueva_fecha_inicio", "inicio", "fecha", "created_at"],
    getTodayISO()
  );

  const diasDuracionRaw = pickField(
    raw,
    ["dias_duracion", "duracion", "dias", "plazo"],
    30
  );

  const precioRaw = pickField(
    raw,
    ["precio_bs", "monto_bs", "precio", "monto", "total_bs", "total"],
    0
  );
  const precio_bs = parseAmountBs(precioRaw);

  const statusData = calculateSubscriptionStatus(fechaInicioRaw, diasDuracionRaw);

  return {
    id,
    cliente,
    whatsapp,
    servicio,
    cuenta_asignada,
    fecha_inicio: statusData.fechaInicio,
    dias_duracion: statusData.diasDuracion,
    precio_bs,
    ...statusData,
  };
}

/**
 * Extrae el arreglo de filas sin importar cómo envuelva el JSON el Google Apps Script
 */
function extractRecordsArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const arrayKeys = [
    "data",
    "records",
    "clientes",
    "suscripciones",
    "ventas",
    "items",
    "rows",
    "result",
  ];

  for (const key of arrayKeys) {
    if (Array.isArray(payload[key])) {
      return payload[key];
    }
  }

  return [];
}

/**
 * Obtiene todas las suscripciones en tiempo real desde Google Apps Script (GET)
 * Sin headers personalizados para evitar preflight CORS en script.google.com
 */
export async function fetchSubscriptions() {
  const baseUrl = getCleanEndpointUrl();
  if (!baseUrl) {
    throw new Error("APPS_SCRIPT_URL no está configurada en src/config.js");
  }

  const separator = baseUrl.includes("?") ? "&" : "?";
  const url = `${baseUrl}${separator}_ts=${Date.now()}`;

  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Error HTTP ${response.status} al consultar Google Apps Script`);
  }

  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : [];
  } catch {
    throw new Error(
      "La respuesta de Google Apps Script no es un JSON válido. Verifica permisos de implementación ('Cualquier persona')."
    );
  }

  if (json && typeof json === "object" && !Array.isArray(json)) {
    if (json.status === "error" || json.ok === false || json.error) {
      throw new Error(json.message || json.error || "Error reportado por Apps Script");
    }
  }

  const rawList = extractRecordsArray(json);

  // Filtrar filas vacías o fila de encabezados si viniera incluida
  return rawList
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      const c = String(item.cliente ?? item.Cliente ?? item.nombre ?? "").trim();
      const s = String(item.servicio ?? item.Servicio ?? item.plan ?? "").trim();
      if (!c && !s) return false;
      if (c.toLowerCase() === "cliente" && s.toLowerCase() === "servicio") return false;
      return true;
    })
    .map((item, idx) => normalizeSubscriptionRecord(item, idx));
}

/**
 * Envía una petición POST a Google Apps Script usando text/plain;charset=utf-8
 * para evitar bloqueos de CORS (preflight OPTIONS).
 */
async function postToAppsScript(payload) {
  const url = getCleanEndpointUrl();
  if (!url) {
    throw new Error("APPS_SCRIPT_URL no está configurada en src/config.js");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify(payload),
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Error HTTP ${response.status} al sincronizar con Apps Script`);
  }

  const text = await response.text();
  if (!text) return { ok: true };

  try {
    const json = JSON.parse(text);
    if (json && (json.status === "error" || json.ok === false || json.success === false)) {
      throw new Error(json.message || json.error || "Operación rechazada por Apps Script");
    }
    return json;
  } catch (err) {
    // Si Apps Script devuelve texto plano como "OK" o "Success", es válido
    if (err instanceof SyntaxError) {
      return { ok: true, raw: text };
    }
    throw err;
  }
}

/**
 * Crea una nueva venta / suscripción en Google Apps Script
 */
export async function createSubscription(formData) {
  const generatedId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `ns-${Date.now()}`;

  const payload = {
    action: "create",
    id: formData.id || generatedId,
    cliente: String(formData.cliente || "").trim(),
    whatsapp: normalizeVenezuelanPhone(formData.whatsapp),
    servicio: String(formData.servicio || "").trim(),
    cuenta_asignada: String(formData.cuenta_asignada || "").trim(),
    fecha_inicio: formData.fecha_inicio || getTodayISO(),
    dias_duracion: Number(formData.dias_duracion) || 30,
    precio_bs: parseAmountBs(formData.precio_bs),
  };

  return postToAppsScript(payload);
}

/**
 * Renueva una suscripción existente por +30 días desde la fecha de hoy
 */
export async function renewSubscription(id, diasDuracion = 30) {
  const payload = {
    action: "renew",
    id,
    nueva_fecha_inicio: getTodayISO(),
    dias_duracion: Number(diasDuracion) || 30,
  };

  return postToAppsScript(payload);
}

/**
 * Elimina una suscripción existente por ID
 */
export async function deleteSubscription(id) {
  const payload = {
    action: "delete",
    id,
  };

  return postToAppsScript(payload);
}
