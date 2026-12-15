import { APPS_SCRIPT_URL, DEFAULT_CATALOG } from "../config.js";
import {
  addDaysISO,
  calculatePaymentState,
  calculateSubscriptionStatus,
  createHistoryEntry,
  formatCurrencyBs,
  getTodayISO,
  normalizeVenezuelanPhone,
  parseAmountBs,
  splitLegacyAccountField,
} from "../utils/formatters.js";

const OVERLAY_STORAGE_KEY = "novastream_v2_records_overlay";
const CATALOG_STORAGE_KEY = "novastream_v2_catalog";
const MOTHERS_STORAGE_KEY = "novastream_v2_mothers";

function readLocalJSON(key, fallback) {
  if (typeof window === "undefined" || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJSON(key, value) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function saveRecordOverlay(id, extraFields) {
  if (!id) return;
  const current = readLocalJSON(OVERLAY_STORAGE_KEY, {});
  current[String(id)] = {
    ...(current[String(id)] || {}),
    ...extraFields,
    _updatedAt: Date.now(),
  };
  writeLocalJSON(OVERLAY_STORAGE_KEY, current);
}

function removeRecordOverlay(id) {
  if (!id) return;
  const current = readLocalJSON(OVERLAY_STORAGE_KEY, {});
  if (current[String(id)]) {
    delete current[String(id)];
    writeLocalJSON(OVERLAY_STORAGE_KEY, current);
  }
}

function getCleanEndpointUrl() {
  return String(APPS_SCRIPT_URL || "")
    .trim()
    .replace(/^\[|\]$/g, "");
}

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

function parseHistorialField(rawHist, overlayHist) {
  if (Array.isArray(rawHist) && rawHist.length > 0) return rawHist;
  if (typeof rawHist === "string" && rawHist.trim()) {
    try {
      const parsed = JSON.parse(rawHist);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // ignore malformed JSON
    }
  }
  if (Array.isArray(overlayHist) && overlayHist.length > 0) return overlayHist;
  return [];
}

/**
 * Normaliza un registro crudo de Google Apps Script (v1 o v2) al modelo completo de NOVASTREAM Control v2
 */
export function normalizeSubscriptionRecord(raw, index = 0, overlayMap = null) {
  const id = String(
    pickField(raw, ["id", "id_venta", "uuid", "row_id", "codigo"], `row-${index}`)
  ).trim();

  const overlays = overlayMap || readLocalJSON(OVERLAY_STORAGE_KEY, {});
  const isV2Row =
    raw &&
    typeof raw === "object" &&
    (Object.prototype.hasOwnProperty.call(raw, "deuda_pendiente") ||
      Object.prototype.hasOwnProperty.call(raw, "historial_json"));
  const ov = isV2Row ? {} : overlays[id] || {};

  const cliente = String(
    pickField(raw, ["cliente", "nombre", "nombre_cliente", "client"], ov.cliente || "")
  ).trim();

  const rawPhone = String(
    pickField(raw, ["whatsapp", "telefono", "celular", "phone"], ov.whatsapp || "")
  ).trim();
  const whatsapp = normalizeVenezuelanPhone(rawPhone);

  const servicio = String(
    pickField(raw, ["servicio", "plan", "producto", "detalle"], ov.servicio || "")
  ).trim();

  const rawCuentaAsignada = String(
    pickField(
      raw,
      ["cuenta_asignada", "cuenta", "credenciales"],
      ov.cuenta_asignada || ""
    )
  ).trim();

  const rawCorreo = String(
    pickField(raw, ["correo_cuenta", "correo", "email"], ov.correo_cuenta || "")
  ).trim();

  const rawPin = String(
    pickField(raw, ["pin_perfil", "perfil", "pin", "clave"], ov.pin_perfil || "")
  ).trim();

  const { correo_cuenta, pin_perfil, cuenta_asignada } = splitLegacyAccountField(
    rawCuentaAsignada,
    rawCorreo,
    rawPin
  );

  const fechaInicioRaw = pickField(
    raw,
    ["fecha_inicio", "nueva_fecha_inicio", "inicio", "fecha", "created_at"],
    ov.fecha_inicio || getTodayISO()
  );

  const diasDuracionRaw = pickField(
    raw,
    ["dias_duracion", "duracion", "dias", "plazo"],
    ov.dias_duracion || 30
  );

  const fechaVencExplicitRaw = pickField(
    raw,
    ["fecha_vencimiento", "vencimiento"],
    ov.fecha_vencimiento || ""
  );

  const precioRaw = pickField(
    raw,
    ["precio_bs", "monto_bs", "precio", "monto", "total_bs", "total"],
    ov.precio_bs ?? 0
  );

  const abonadoRaw = pickField(
    raw,
    ["monto_abonado", "abonado", "pagado_bs"],
    ov.monto_abonado ?? ""
  );

  const deudaRaw = pickField(
    raw,
    ["deuda_pendiente", "deuda", "saldo_pendiente"],
    ov.deuda_pendiente ?? ""
  );

  const payment = calculatePaymentState({
    precio_bs: precioRaw,
    monto_abonado: abonadoRaw,
    deuda_pendiente: deudaRaw,
  });

  const referencia = String(
    pickField(raw, ["referencia", "ref", "referencia_interna"], ov.referencia || "")
  ).trim();

  const proveedor = String(
    pickField(raw, ["proveedor", "supplier"], ov.proveedor || "")
  ).trim();

  const notas = String(
    pickField(raw, ["notas", "observaciones", "nota"], ov.notas || "")
  ).trim();

  const ultimo_pago_fecha = String(
    pickField(raw, ["ultimo_pago_fecha"], ov.ultimo_pago_fecha || "")
  ).trim();

  const ultimoPagoMontoRaw = pickField(
    raw,
    ["ultimo_pago_monto"],
    ov.ultimo_pago_monto ?? ""
  );
  const ultimo_pago_monto =
    ultimoPagoMontoRaw !== "" ? parseAmountBs(ultimoPagoMontoRaw) : undefined;

  const historial = parseHistorialField(
    raw.historial ?? raw.historial_json,
    ov.historial
  );

  const statusData = calculateSubscriptionStatus(
    fechaInicioRaw,
    diasDuracionRaw,
    fechaVencExplicitRaw
  );

  return {
    id,
    cliente,
    whatsapp,
    servicio,
    cuenta_asignada,
    correo_cuenta,
    pin_perfil,
    referencia,
    proveedor,
    notas,
    fecha_inicio: statusData.fechaInicio,
    dias_duracion: statusData.diasDuracion,
    fecha_vencimiento: statusData.fechaVencimientoISO,
    ...payment,
    ultimo_pago_fecha: ultimo_pago_fecha || statusData.fechaInicio,
    ultimo_pago_monto,
    historial,
    ...statusData,
  };
}

export function normalizeCatalogItem(raw, idx = 0) {
  return {
    id: String(raw.id || `cat-${idx}-${Date.now()}`),
    nombre: String(raw.nombre || "").trim(),
    categoria: String(raw.categoria || "Individual").trim(),
    precio_bs: parseAmountBs(raw.precio_bs),
    referencia_usd: String(raw.referencia_usd || "").trim(),
    duracion_dias: Math.max(1, Number.parseInt(raw.duracion_dias, 10) || 30),
    cupos_cuenta_madre: Math.max(
      1,
      Number.parseInt(raw.cupos_cuenta_madre, 10) || 5
    ),
    activo:
      raw.activo === false ||
      String(raw.activo).toLowerCase() === "false" ||
      raw.activo === 0
        ? false
        : true,
  };
}

function extractRecordsArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const arrayKeys = [
    "records",
    "data",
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
 * Obtiene clientes, catálogo de precios y configuración de cuentas madre desde Google Apps Script.
 * Compatible tanto con Apps Script v1 como v2.
 */
export async function fetchCRMData() {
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

  const backendVersion =
    json && typeof json === "object" && !Array.isArray(json) && json.version >= 2
      ? Number(json.version)
      : 1;

  const overlays = readLocalJSON(OVERLAY_STORAGE_KEY, {});
  const rawList = extractRecordsArray(json);

  const records = rawList
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      const c = String(item.cliente ?? item.Cliente ?? item.nombre ?? "").trim();
      const s = String(item.servicio ?? item.Servicio ?? item.plan ?? "").trim();
      if (!c && !s) return false;
      if (c.toLowerCase() === "cliente" && s.toLowerCase() === "servicio") {
        return false;
      }
      return true;
    })
    .map((item, idx) => normalizeSubscriptionRecord(item, idx, overlays));

  // Catálogo: si el backend v2 trae filas en "Catalogo", usarlas; si está vacío, usar localStorage o DEFAULT_CATALOG
  let catalog = null;
  if (
    backendVersion >= 2 &&
    Array.isArray(json.catalog) &&
    json.catalog.length > 0
  ) {
    catalog = json.catalog
      .filter((c) => c && c.nombre)
      .map((c, idx) => normalizeCatalogItem(c, idx));
    writeLocalJSON(CATALOG_STORAGE_KEY, catalog);
  } else {
    const localCat = readLocalJSON(CATALOG_STORAGE_KEY, null);
    catalog =
      Array.isArray(localCat) && localCat.length > 0
        ? localCat.map((c, idx) => normalizeCatalogItem(c, idx))
        : DEFAULT_CATALOG;
  }

  // Configuración de cuentas madre
  let motherAccounts = [];
  if (
    backendVersion >= 2 &&
    Array.isArray(json.motherAccounts) &&
    json.motherAccounts.length > 0
  ) {
    motherAccounts = json.motherAccounts;
    writeLocalJSON(MOTHERS_STORAGE_KEY, motherAccounts);
  } else {
    motherAccounts = readLocalJSON(MOTHERS_STORAGE_KEY, []);
  }

  return {
    records,
    catalog,
    motherAccounts,
    backendVersion,
  };
}

/**
 * Alias retrocompatible
 */
export async function fetchSubscriptions() {
  const { records } = await fetchCRMData();
  return records;
}

/**
 * Petición POST CORS-safe (text/plain;charset=utf-8) hacia Google Apps Script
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
    if (
      json &&
      (json.status === "error" || json.ok === false || json.success === false)
    ) {
      const err = new Error(
        json.message || json.error || "Operación rechazada por Apps Script"
      );
      err.code = json.message === "Acción no válida" ? "LEGACY_V1_ACTION" : "API_ERROR";
      throw err;
    }
    return json;
  } catch (err) {
    if (err instanceof SyntaxError) {
      return { ok: true, raw: text };
    }
    throw err;
  }
}

/**
 * Crea una nueva venta completa con soporte de deuda, correo madre, PIN y bitácora inicial
 */
export async function createSubscription(formData) {
  const generatedId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `ns-${Date.now()}`;

  const id = String(formData.id || generatedId);
  const fecha_inicio = formData.fecha_inicio || getTodayISO();
  const statusInfo = calculateSubscriptionStatus(
    fecha_inicio,
    formData.dias_duracion || 30,
    formData.fecha_vencimiento || ""
  );

  const payment = calculatePaymentState({
    precio_bs: formData.precio_bs,
    monto_abonado: formData.monto_abonado,
    deuda_pendiente: formData.deuda_pendiente,
  });

  const correo_cuenta = String(formData.correo_cuenta || "").trim();
  const pin_perfil = String(formData.pin_perfil || "").trim();
  const cuenta_asignada =
    [correo_cuenta, pin_perfil].filter(Boolean).join(" · ") ||
    String(formData.cuenta_asignada || "").trim();

  const initialEntry = createHistoryEntry({
    tipo: "venta",
    titulo: "Suscripción creada",
    detalle: `${formData.servicio || "Servicio"} · Cobrado: ${formatCurrencyBs(
      payment.monto_abonado
    )}${
      payment.deuda_pendiente > 0
        ? ` (Deuda: ${formatCurrencyBs(payment.deuda_pendiente)})`
        : ""
    }`,
    monto_bs: payment.monto_abonado,
    fecha: fecha_inicio,
  });

  const historial =
    Array.isArray(formData.historial) && formData.historial.length > 0
      ? formData.historial
      : [initialEntry];

  const recordPayload = {
    action: "create",
    id,
    cliente: String(formData.cliente || "").trim(),
    whatsapp: normalizeVenezuelanPhone(formData.whatsapp),
    servicio: String(formData.servicio || "").trim(),
    cuenta_asignada,
    correo_cuenta,
    pin_perfil,
    referencia: String(formData.referencia || "").trim(),
    proveedor: String(formData.proveedor || "").trim(),
    notas: String(formData.notas || "").trim(),
    fecha_inicio: statusInfo.fechaInicio,
    dias_duracion: statusInfo.diasDuracion,
    fecha_vencimiento: statusInfo.fechaVencimientoISO,
    precio_bs: payment.precio_bs,
    monto_abonado: payment.monto_abonado,
    deuda_pendiente: payment.deuda_pendiente,
    ultimo_pago_fecha: fecha_inicio,
    ultimo_pago_monto: payment.monto_abonado,
    historial_json: JSON.stringify(historial),
  };

  saveRecordOverlay(id, { ...recordPayload, historial });
  await postToAppsScript(recordPayload);
  return normalizeSubscriptionRecord({ ...recordPayload, historial });
}

/**
 * Actualiza cualquier campo de un cliente (Edición completa, Inline Edit, Abonos o Bitácora).
 * Si el Apps Script aún está en v1, aplica fallback inteligente (delete + create con mismo ID)
 * y guarda campos extendidos en overlay local sin perder datos.
 */
export async function updateSubscription(id, updatedFields) {
  const statusInfo = calculateSubscriptionStatus(
    updatedFields.fecha_inicio || getTodayISO(),
    updatedFields.dias_duracion || 30,
    updatedFields.fecha_vencimiento || ""
  );

  const payment = calculatePaymentState({
    precio_bs: updatedFields.precio_bs,
    monto_abonado: updatedFields.monto_abonado,
    deuda_pendiente: updatedFields.deuda_pendiente,
  });

  const correo_cuenta = String(updatedFields.correo_cuenta ?? "").trim();
  const pin_perfil = String(updatedFields.pin_perfil ?? "").trim();
  const cuenta_asignada =
    [correo_cuenta, pin_perfil].filter(Boolean).join(" · ") ||
    String(updatedFields.cuenta_asignada || "").trim();

  const historial = Array.isArray(updatedFields.historial)
    ? updatedFields.historial
    : [];

  const payload = {
    action: "update",
    id: String(id),
    cliente: String(updatedFields.cliente || "").trim(),
    whatsapp: normalizeVenezuelanPhone(updatedFields.whatsapp),
    servicio: String(updatedFields.servicio || "").trim(),
    cuenta_asignada,
    correo_cuenta,
    pin_perfil,
    referencia: String(updatedFields.referencia || "").trim(),
    proveedor: String(updatedFields.proveedor || "").trim(),
    notas: String(updatedFields.notas || "").trim(),
    fecha_inicio: statusInfo.fechaInicio,
    dias_duracion: statusInfo.diasDuracion,
    fecha_vencimiento: statusInfo.fechaVencimientoISO,
    precio_bs: payment.precio_bs,
    monto_abonado: payment.monto_abonado,
    deuda_pendiente: payment.deuda_pendiente,
    ultimo_pago_fecha:
      updatedFields.ultimo_pago_fecha || statusInfo.fechaInicio,
    ultimo_pago_monto:
      updatedFields.ultimo_pago_monto !== undefined
        ? parseAmountBs(updatedFields.ultimo_pago_monto)
        : payment.monto_abonado,
    historial_json: JSON.stringify(historial),
  };

  saveRecordOverlay(id, { ...payload, historial });

  try {
    await postToAppsScript(payload);
  } catch (err) {
    if (err?.code === "LEGACY_V1_ACTION") {
      // Fallback transparente si el usuario aún no ha pegado Código.gs v2
      await postToAppsScript({ action: "delete", id: String(id) });
      await postToAppsScript({ ...payload, action: "create" });
    } else {
      throw err;
    }
  }

  return normalizeSubscriptionRecord({ ...payload, historial });
}

/**
 * Renovación Rápida (+30 días / +90 días = +3 meses) en 1 toque:
 * - Suma los días a la fecha de vencimiento actual (o desde hoy si ya estaba vencido)
 * - Limpia la deuda pendiente a 0 Bs
 * - Registra el ingreso cobrado en el día y lo añade a la Bitácora
 */
export async function renewSubscriptionQuick(existingItem, extraDays = 30) {
  const today = getTodayISO();
  const daysToAdd = Number(extraDays) || 30;

  // Si aún está activo o vence hoy, sumar días a su fecha de vencimiento para no quitarle días restantes.
  // Si ya estaba vencido, iniciar nuevo ciclo desde hoy.
  const baseExpiration =
    existingItem.diasRestantes >= 0
      ? existingItem.fechaVencimientoISO
      : today;

  const nuevaFechaVencimiento = addDaysISO(baseExpiration, daysToAdd);

  // Calcular monto cobrado en esta renovación (proporcional si renueva +90d sobre un plan de 30d)
  const basePrice = Number(existingItem.precio_bs) || 0;
  const baseCycle = Number(existingItem.dias_duracion) || 30;
  const multiplier =
    daysToAdd === 90 && baseCycle <= 35 ? 3 : 1;
  const montoCobradoHoy = Math.round(basePrice * multiplier * 100) / 100;

  const nuevaFechaInicio = today;
  const statusInfo = calculateSubscriptionStatus(
    nuevaFechaInicio,
    daysToAdd,
    nuevaFechaVencimiento
  );

  const labelPeriodo = daysToAdd === 90 ? "+3 meses (+90d)" : `+${daysToAdd} días`;
  const prevDeuda = Number(existingItem.deuda_pendiente) || 0;

  const renewalEntry = createHistoryEntry({
    tipo: "renovacion",
    titulo: `Renovación rápida ${labelPeriodo}`,
    detalle: `Nuevo vencimiento: ${statusInfo.fechaVencimientoDisplay} · Ingreso registrado: ${formatCurrencyBs(
      montoCobradoHoy
    )}${prevDeuda > 0 ? " (deuda anterior limpiada a 0 Bs)" : ""}`,
    monto_bs: montoCobradoHoy,
    fecha: today,
  });

  const prevHist = Array.isArray(existingItem.historial)
    ? existingItem.historial
    : [];
  const historial = [renewalEntry, ...prevHist];

  const payload = {
    action: "renew",
    id: String(existingItem.id),
    nueva_fecha_inicio: nuevaFechaInicio,
    fecha_inicio: nuevaFechaInicio,
    dias_duracion: statusInfo.diasDuracion,
    fecha_vencimiento: nuevaFechaVencimiento,
    precio_bs: montoCobradoHoy || basePrice,
    monto_abonado: montoCobradoHoy || basePrice,
    deuda_pendiente: 0,
    ultimo_pago_fecha: today,
    ultimo_pago_monto: montoCobradoHoy,
    historial_json: JSON.stringify(historial),
  };

  saveRecordOverlay(existingItem.id, {
    ...existingItem,
    ...payload,
    historial,
  });

  await postToAppsScript(payload);

  return normalizeSubscriptionRecord({
    ...existingItem,
    ...payload,
    historial,
  });
}

/**
 * Elimina una suscripción por ID
 */
export async function deleteSubscription(id) {
  removeRecordOverlay(id);
  return postToAppsScript({
    action: "delete",
    id: String(id),
  });
}

/**
 * Sincroniza la lista completa del catálogo "Precios y Servicios" con Google Sheets
 */
export async function saveCatalogToCloud(catalogItems) {
  const normalized = catalogItems.map((c, idx) => normalizeCatalogItem(c, idx));
  writeLocalJSON(CATALOG_STORAGE_KEY, normalized);

  try {
    await postToAppsScript({
      action: "save_catalog",
      items: normalized,
    });
    return { syncedCloud: true, items: normalized };
  } catch (err) {
    if (err?.code === "LEGACY_V1_ACTION") {
      return { syncedCloud: false, items: normalized };
    }
    throw err;
  }
}

/**
 * Guarda configuración personalizada de una Cuenta Madre (ej. cupos máximos, proveedor, clave)
 */
export async function saveMotherAccountToCloud(motherConfig) {
  const cleanCorreo = String(motherConfig.correo || "").trim();
  if (!cleanCorreo) return null;

  const current = readLocalJSON(MOTHERS_STORAGE_KEY, []);
  const key = cleanCorreo.toLowerCase();
  const existingIdx = current.findIndex(
    (m) => String(m.correo || "").trim().toLowerCase() === key
  );

  const entry = {
    correo: cleanCorreo,
    servicio: String(motherConfig.servicio || "").trim(),
    cupos_max: Math.max(1, Number.parseInt(motherConfig.cupos_max, 10) || 5),
    clave_maestra: String(motherConfig.clave_maestra || "").trim(),
    proveedor: String(motherConfig.proveedor || "").trim(),
    notas: String(motherConfig.notas || "").trim(),
  };

  if (existingIdx >= 0) {
    current[existingIdx] = { ...current[existingIdx], ...entry };
  } else {
    current.push(entry);
  }
  writeLocalJSON(MOTHERS_STORAGE_KEY, current);

  try {
    await postToAppsScript({
      action: "save_mother_account",
      ...entry,
    });
    return { syncedCloud: true, entry, list: current };
  } catch (err) {
    if (err?.code === "LEGACY_V1_ACTION") {
      return { syncedCloud: false, entry, list: current };
    }
    throw err;
  }
}
