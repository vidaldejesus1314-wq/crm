import { DEFAULT_CATALOG, STORE_URL } from "../config.js";

const MS_PER_DAY = 86400000;

/**
 * Devuelve la fecha local actual en formato YYYY-MM-DD
 */
export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Hora actual HH:MM para bitácora
 */
export function getNowTimeLabel() {
  const now = new Date();
  return now.toLocaleTimeString("es-VE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Normaliza cualquier fecha proveniente de inputs o Google Sheets a YYYY-MM-DD
 * evitando desfases de zona horaria.
 */
export function normalizeDateISO(raw) {
  if (!raw) return getTodayISO();

  const str = String(raw).trim();

  const isoPlainMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoPlainMatch) {
    const [, y, m, d] = isoPlainMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  const latamMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (latamMatch) {
    const [, d, m, y] = latamMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  return getTodayISO();
}

export function isValidDateInput(raw) {
  if (!raw) return false;
  const str = String(raw).trim();
  return (
    /^\d{4}-\d{1,2}-\d{1,2}$/.test(str) ||
    /^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(str) ||
    !Number.isNaN(new Date(str).getTime())
  );
}

function isoToUTC(isoDate) {
  const norm = normalizeDateISO(isoDate);
  const [y, m, d] = norm.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function utcToISO(utcMs) {
  const dt = new Date(utcMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(isoDate, days) {
  const baseUTC = isoToUTC(isoDate);
  return utcToISO(baseUTC + Number(days || 0) * MS_PER_DAY);
}

export function diffDaysISO(startISO, endISO) {
  return Math.round((isoToUTC(endISO) - isoToUTC(startISO)) / MS_PER_DAY);
}

/**
 * Formatea YYYY-MM-DD a DD/MM/YYYY
 */
export function formatDateDisplay(isoDate) {
  if (!isoDate) return "—";
  const normalized = normalizeDateISO(isoDate);
  const [y, m, d] = normalized.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Calcula estado de suscripción soportando tanto fecha_inicio + dias_duracion
 * como edición directa de fecha_vencimiento.
 */
export function calculateSubscriptionStatus(
  fechaInicioRaw,
  diasDuracionRaw,
  fechaVencimientoExplicitRaw = ""
) {
  const fechaInicio = normalizeDateISO(fechaInicioRaw);
  const startUTC = isoToUTC(fechaInicio);

  let endUTC;
  let diasDuracion;

  if (isValidDateInput(fechaVencimientoExplicitRaw)) {
    const explicitEndISO = normalizeDateISO(fechaVencimientoExplicitRaw);
    endUTC = isoToUTC(explicitEndISO);
    const computedDays = Math.round((endUTC - startUTC) / MS_PER_DAY);
    diasDuracion =
      computedDays > 0
        ? computedDays
        : Math.max(1, Number.parseInt(diasDuracionRaw, 10) || 30);
  } else {
    diasDuracion = Math.max(1, Number.parseInt(diasDuracionRaw, 10) || 30);
    endUTC = startUTC + diasDuracion * MS_PER_DAY;
  }

  const fechaVencimientoISO = utcToISO(endUTC);
  const fechaVencimientoDisplay = formatDateDisplay(fechaVencimientoISO);

  const todayUTC = isoToUTC(getTodayISO());
  const diasRestantes = Math.round((endUTC - todayUTC) / MS_PER_DAY);

  let status = "active";
  let statusLabel = "Activo";

  if (diasRestantes <= 0) {
    status = "expired";
    statusLabel = "Vencido";
  } else if (diasRestantes <= 3) {
    status = "expiring";
    statusLabel = "Por vencer";
  }

  let remainingText = "";
  if (diasRestantes > 1) {
    remainingText = `${diasRestantes} días restantes`;
  } else if (diasRestantes === 1) {
    remainingText = "1 día restante";
  } else if (diasRestantes === 0) {
    remainingText = "Vence hoy (0d)";
  } else if (diasRestantes === -1) {
    remainingText = "Venció hace 1 día";
  } else {
    remainingText = `Venció hace ${Math.abs(diasRestantes)} días`;
  }

  return {
    fechaInicio,
    diasDuracion,
    fechaVencimientoISO,
    fechaVencimientoDisplay,
    diasRestantes,
    status,
    statusLabel,
    remainingText,
  };
}

/**
 * Verifica si una fecha YYYY-MM-DD cae en el mes calendario actual
 */
export function isCurrentMonthISO(isoDate, todayISO = getTodayISO()) {
  if (!isValidDateInput(isoDate)) return false;
  const norm = normalizeDateISO(isoDate);
  return norm.slice(0, 7) === todayISO.slice(0, 7);
}

/**
 * Verifica si una fecha ocurrió en los últimos N días (ej. 7 días para Recientes / Semana)
 */
export function isWithinPastDays(isoDate, maxDays = 7, todayISO = getTodayISO()) {
  if (!isValidDateInput(isoDate)) return false;
  const diff = diffDaysISO(normalizeDateISO(isoDate), todayISO);
  return diff >= 0 && diff <= maxDays;
}

/**
 * Convierte teléfonos venezolanos automáticamente a 584141234567
 */
export function normalizeVenezuelanPhone(input) {
  if (!input) return "";
  let digits = String(input).replace(/\D/g, "");
  if (!digits) return "";

  if (digits.startsWith("0058")) {
    digits = "58" + digits.slice(4);
  }
  if (digits.startsWith("580") && digits.length >= 13) {
    digits = "58" + digits.slice(3);
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return "58" + digits.slice(1);
  }
  if (digits.startsWith("04") || digits.startsWith("02")) {
    return "58" + digits.slice(1);
  }
  if (digits.length === 10 && /^(412|414|416|424|426|2\d{2})/.test(digits)) {
    return "58" + digits;
  }

  return digits;
}

/**
 * Parsea montos en Bolívares aceptando formatos "1.250,50", "1,250.50", "1.250", "450,50", "450"
 */
export function parseAmountBs(raw) {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? Math.round(raw * 100) / 100 : 0;
  }
  if (raw === null || raw === undefined || raw === "") return 0;

  let cleaned = String(raw)
    .replace(/[^\d.,-]/g, "")
    .trim();
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");

  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    const parts = cleaned.split(",");
    if (parts.length > 2 || parts[1]?.length === 3) {
      cleaned = cleaned.replace(/,/g, "");
    } else {
      cleaned = cleaned.replace(",", ".");
    }
  } else if (hasDot) {
    const parts = cleaned.split(".");
    if (parts.length > 2) {
      cleaned = cleaned.replace(/\./g, "");
    } else if (parts[1]?.length === 3) {
      cleaned = cleaned.replace(".", "");
    }
  }

  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

/**
 * Formatea un monto numérico en Bolívares (Bs)
 */
export function formatCurrencyBs(value) {
  const num = Number(value) || 0;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return (
    new Intl.NumberFormat("es-VE", {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(num) + " Bs"
  );
}

/**
 * Calcula estado de pago, monto abonado y deuda pendiente con consistencia contable
 */
export function calculatePaymentState({
  precio_bs,
  monto_abonado,
  deuda_pendiente,
}) {
  const precio = Math.max(0, parseAmountBs(precio_bs));
  const hasAbonado =
    monto_abonado !== undefined && monto_abonado !== null && monto_abonado !== "";
  const hasDeuda =
    deuda_pendiente !== undefined &&
    deuda_pendiente !== null &&
    deuda_pendiente !== "";

  let abonado = precio;
  let deuda = 0;

  if (hasDeuda && hasAbonado) {
    abonado = Math.max(0, parseAmountBs(monto_abonado));
    deuda = Math.max(0, parseAmountBs(deuda_pendiente));
  } else if (hasDeuda) {
    deuda = Math.max(0, parseAmountBs(deuda_pendiente));
    abonado = Math.max(0, Math.round((precio - deuda) * 100) / 100);
  } else if (hasAbonado) {
    abonado = Math.max(0, parseAmountBs(monto_abonado));
    deuda = Math.max(0, Math.round((precio - abonado) * 100) / 100);
  }

  let estado_pago = "pagado";
  let estadoPagoLabel = "Pagado";

  if (deuda > 0.009) {
    if (abonado > 0.009) {
      estado_pago = "parcial";
      estadoPagoLabel = "Abono parcial";
    } else {
      estado_pago = "pendiente";
      estadoPagoLabel = "Por cobrar";
    }
  } else {
    deuda = 0;
  }

  return {
    precio_bs: precio,
    monto_abonado: abonado,
    deuda_pendiente: deuda,
    estado_pago,
    estadoPagoLabel,
  };
}

/**
 * Separa un campo combinado antiguo ("correo@mail.com · Perfil 2 PIN 1234")
 * en { correo_cuenta, pin_perfil }
 */
export function splitLegacyAccountField(cuentaAsignada, explicitCorreo, explicitPin) {
  const rawCorreo = String(explicitCorreo || "").trim();
  const rawPin = String(explicitPin || "").trim();
  const legacy = String(cuentaAsignada || "").trim();

  if (rawCorreo) {
    return {
      correo_cuenta: rawCorreo,
      pin_perfil: rawPin,
      cuenta_asignada: [rawCorreo, rawPin].filter(Boolean).join(" · ") || legacy,
    };
  }

  if (!legacy) {
    return { correo_cuenta: "", pin_perfil: rawPin, cuenta_asignada: rawPin };
  }

  const emails = extractEmails(legacy);
  if (emails.length > 0) {
    let remainder = legacy;
    for (const em of emails) {
      remainder = remainder.replace(new RegExp(em.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "");
    }
    remainder = remainder
      .replace(/^[\s·|/\-,:;]+/, "")
      .replace(/[\s·|/\-,:;]+$/, "")
      .trim();

    const correoStr = emails.join(", ");
    const pinStr = rawPin || remainder;
    return {
      correo_cuenta: correoStr,
      pin_perfil: pinStr,
      cuenta_asignada: [correoStr, pinStr].filter(Boolean).join(" · "),
    };
  }

  return {
    correo_cuenta: legacy,
    pin_perfil: rawPin,
    cuenta_asignada: [legacy, rawPin].filter(Boolean).join(" · "),
  };
}

/**
 * Extrae todos los correos electrónicos presentes en un texto
 */
export function extractEmails(text) {
  if (!text) return [];
  const matches = String(text).match(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g);
  if (!matches) return [];
  const seen = new Set();
  const result = [];
  for (const m of matches) {
    const lower = m.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(m.trim());
    }
  }
  return result;
}

/**
 * Infiere cupos máximos por defecto según el servicio y el catálogo
 */
export function inferDefaultSlotsForService(servicioText, catalog = DEFAULT_CATALOG) {
  const norm = normalizeSearchText(servicioText);
  if (!norm) return 5;

  // Buscar coincidencia exacta primero
  for (const cat of catalog) {
    if (normalizeSearchText(cat.nombre) === norm && Number(cat.cupos_cuenta_madre) > 0) {
      return Number(cat.cupos_cuenta_madre);
    }
  }

  // Buscar coincidencia parcial (para servicios individuales o combos)
  if (norm.includes("netflix")) return 5;
  if (norm.includes("disney")) return 6;
  if (norm.includes("spotify")) return 6;
  if (norm.includes("prime")) return 6;
  if (norm.includes("max") || norm.includes("hbo")) return 5;
  if (norm.includes("crunchyroll")) return 4;
  if (norm.includes("youtube")) return 5;
  if (norm.includes("canva")) return 5;
  if (norm.includes("gemini")) return 1;
  if (norm.includes("chatgpt")) return 5;
  if (norm.includes("iptv") || norm.includes("magis")) return 3;

  for (const cat of catalog) {
    const catNorm = normalizeSearchText(cat.nombre);
    if (catNorm && norm.includes(catNorm) && Number(cat.cupos_cuenta_madre) > 0) {
      return Number(cat.cupos_cuenta_madre);
    }
  }

  return 5;
}

/**
 * Agrupa todas las suscripciones por Correo Electrónico ("Cuenta Madre")
 * para control de cupos y prevención de sobreventa.
 */
export function buildMotherAccountsSummary(
  records = [],
  catalog = DEFAULT_CATALOG,
  motherConfigs = []
) {
  const configMap = new Map();
  for (const cfg of motherConfigs) {
    const key = String(cfg?.correo || "").trim().toLowerCase();
    if (key) {
      configMap.set(key, cfg);
    }
  }

  const groups = new Map();

  // Incluir también cuentas madre registradas manualmente aunque tengan 0 clientes aún
  for (const [key, cfg] of configMap.entries()) {
    groups.set(key, {
      key,
      correo: String(cfg.correo).trim(),
      clientes: [],
      serviciosSet: new Set(cfg.servicio ? [String(cfg.servicio).trim()] : []),
      proveedor: String(cfg.proveedor || "").trim(),
      clave_maestra: String(cfg.clave_maestra || "").trim(),
      notas: String(cfg.notas || "").trim(),
      configuredMax: Number(cfg.cupos_max) > 0 ? Number(cfg.cupos_max) : null,
    });
  }

  for (const item of records) {
    const emails = extractEmails(item.correo_cuenta || item.cuenta_asignada);
    for (const email of emails) {
      const key = email.toLowerCase();
      if (!groups.has(key)) {
        const cfg = configMap.get(key);
        groups.set(key, {
          key,
          correo: cfg?.correo || email,
          clientes: [],
          serviciosSet: new Set(),
          proveedor: String(cfg?.proveedor || item.proveedor || "").trim(),
          clave_maestra: String(cfg?.clave_maestra || "").trim(),
          notas: String(cfg?.notas || "").trim(),
          configuredMax: Number(cfg?.cupos_max) > 0 ? Number(cfg.cupos_max) : null,
        });
      }
      const group = groups.get(key);
      group.clientes.push(item);
      if (item.servicio) group.serviciosSet.add(item.servicio);
      if (!group.proveedor && item.proveedor) group.proveedor = item.proveedor;
    }
  }

  const summaryList = [];
  for (const group of groups.values()) {
    const servicios = Array.from(group.serviciosSet);
    const primaryService = servicios[0] || "Streaming";
    const cupos_max =
      group.configuredMax ||
      inferDefaultSlotsForService(servicios.join(" "), catalog);

    const ocupados = group.clientes.length;
    const vencidosEnCuenta = group.clientes.filter(
      (c) => c.status === "expired"
    ).length;
    const libres = Math.max(0, cupos_max - ocupados);
    const isFull = ocupados >= cupos_max;
    const isOverCapacity = ocupados > cupos_max;

    let quotaStatus = "available"; // verde
    if (isOverCapacity) quotaStatus = "over"; // rojo alerta
    else if (isFull) quotaStatus = "full"; // rojo/ámbar lleno
    else if (libres === 1 && cupos_max > 1) quotaStatus = "tight"; // ámbar último cupo

    summaryList.push({
      key: group.key,
      correo: group.correo,
      servicio: primaryService,
      servicios,
      proveedor: group.proveedor,
      clave_maestra: group.clave_maestra,
      notas: group.notas,
      cupos_max,
      ocupados,
      libres,
      vencidosEnCuenta,
      isFull,
      isOverCapacity,
      quotaStatus,
      clientes: group.clientes,
    });
  }

  // Ordenar: primero las más ocupadas / con sobrecupo para visibilidad inmediata
  summaryList.sort((a, b) => {
    const ratioA = a.ocupados / Math.max(1, a.cupos_max);
    const ratioB = b.ocupados / Math.max(1, b.cupos_max);
    if (ratioB !== ratioA) return ratioB - ratioA;
    return b.ocupados - a.ocupados;
  });

  return summaryList;
}

/**
 * Verifica si asignar un correo causará cuenta llena / sobreventa (excluyendo el propio cliente si se está editando)
 */
export function checkMotherAccountQuotaAlert(
  correoInput,
  motherSummaryList = [],
  excludeClientId = null,
  servicioInput = "",
  catalog = DEFAULT_CATALOG
) {
  const emails = extractEmails(correoInput);
  if (emails.length === 0) return null;

  const warnings = [];
  for (const email of emails) {
    const key = email.toLowerCase();
    const found = motherSummaryList.find((m) => m.key === key);
    if (!found) continue;

    const currentOthers = excludeClientId
      ? found.clientes.filter((c) => String(c.id) !== String(excludeClientId)).length
      : found.clientes.length;

    const maxSlots =
      found.cupos_max || inferDefaultSlotsForService(servicioInput, catalog);

    if (currentOthers >= maxSlots) {
      warnings.push({
        correo: found.correo,
        ocupados: currentOthers,
        cupos_max: maxSlots,
        vencidosEnCuenta: found.vencidosEnCuenta,
        severity: "full",
        message: `Cuenta llena (${currentOthers}/${maxSlots} perfiles ocupados en ${found.correo}). Asignarla generará sobrecupo.`,
      });
    } else if (maxSlots > 1 && currentOthers === maxSlots - 1) {
      warnings.push({
        correo: found.correo,
        ocupados: currentOthers,
        cupos_max: maxSlots,
        vencidosEnCuenta: found.vencidosEnCuenta,
        severity: "last_slot",
        message: `Último cupo libre en ${found.correo} (quedará ${maxSlots}/${maxSlots}).`,
      });
    }
  }

  return warnings.length > 0 ? warnings[0] : null;
}

/**
 * Construye el enlace de recordatorio de vencimiento por WhatsApp
 */
export function buildWhatsAppReminderUrl({
  cliente,
  whatsapp,
  servicio,
  fechaVencimientoDisplay,
}) {
  const cleanPhone = normalizeVenezuelanPhone(whatsapp);
  const nombre = (cliente || "Cliente").trim();
  const plan = (servicio || "Streaming").trim();
  const vence = fechaVencimientoDisplay || "";

  const message = `¡Hola ${nombre}! 👋 Te recordamos desde *NOVASTREAM* que tu plan de *${plan}* vence el *${vence}*. Para renovar sin interrupciones, arma tu pedido en segundos aquí 👇 ${STORE_URL}`;

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Construye el enlace de Cobro de Deuda por WhatsApp en 1 clic
 */
export function buildWhatsAppDebtUrl({
  cliente,
  whatsapp,
  servicio,
  precio_bs,
  monto_abonado,
  deuda_pendiente,
}) {
  const cleanPhone = normalizeVenezuelanPhone(whatsapp);
  const nombre = (cliente || "Cliente").trim();
  const plan = (servicio || "Streaming").trim();
  const totalTxt = formatCurrencyBs(precio_bs);
  const abonadoTxt = formatCurrencyBs(monto_abonado);
  const deudaTxt = formatCurrencyBs(deuda_pendiente);

  let message = "";
  if (Number(monto_abonado) > 0) {
    message = `¡Hola ${nombre}! 👋 Te escribimos desde *NOVASTREAM* respecto a tu suscripción de *${plan}*. Actualmente registramos un abono de *${abonadoTxt}* (de un total de *${totalTxt}*), quedando un saldo pendiente de *${deudaTxt}*. Quedamos atentos a tu pago para dejar tu cuenta 100% al día. ¡Muchas gracias! 🙌`;
  } else {
    message = `¡Hola ${nombre}! 👋 Te escribimos desde *NOVASTREAM* para recordarte que tienes un saldo pendiente por cancelar de *${deudaTxt}* correspondiente a tu plan de *${plan}*. Quedamos atentos a tu comprobante de pago para mantener tu servicio activo. ¡Muchas gracias! 🙌`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Crea una entrada estandarizada para la Bitácora (historial del cliente)
 */
export function createHistoryEntry({
  tipo = "nota",
  titulo = "",
  detalle = "",
  monto_bs = 0,
  fecha = getTodayISO(),
}) {
  return {
    id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fecha,
    hora: getNowTimeLabel(),
    tipo, // "venta" | "renovacion" | "abono" | "migracion" | "edicion" | "nota"
    titulo,
    detalle,
    monto_bs: parseAmountBs(monto_bs),
  };
}

/**
 * Compara el estado anterior y el nuevo de un cliente para registrar automáticamente
 * en su Bitácora abonos parciales, pagos de deuda, cambios/migraciones de correo y ajustes.
 */
export function buildAutomaticUpdateHistory(prevItem, nextItem) {
  const entries = [];
  if (!prevItem || !nextItem) return entries;

  const prevCorreo = String(prevItem.correo_cuenta || "").trim();
  const nextCorreo = String(nextItem.correo_cuenta || "").trim();
  if (prevCorreo.toLowerCase() !== nextCorreo.toLowerCase()) {
    entries.push(
      createHistoryEntry({
        tipo: "migracion",
        titulo: "Cambio de cuenta / correo",
        detalle: `${prevCorreo || "Sin correo"} → ${
          nextCorreo || "Sin correo"
        } (mantiene vencimiento ${nextItem.fechaVencimientoDisplay})`,
      })
    );
  }

  const prevPin = String(prevItem.pin_perfil || "").trim();
  const nextPin = String(nextItem.pin_perfil || "").trim();
  if (prevPin !== nextPin && (prevPin || nextPin)) {
    entries.push(
      createHistoryEntry({
        tipo: "edicion",
        titulo: "Actualización de perfil / PIN",
        detalle: `${prevPin || "Sin PIN"} → ${nextPin || "Sin PIN"}`,
      })
    );
  }

  const prevAbono = Number(prevItem.monto_abonado) || 0;
  const nextAbono = Number(nextItem.monto_abonado) || 0;
  const prevDeuda = Number(prevItem.deuda_pendiente) || 0;
  const nextDeuda = Number(nextItem.deuda_pendiente) || 0;

  if (nextAbono > prevAbono && prevDeuda > 0) {
    const delta = Math.round((nextAbono - prevAbono) * 100) / 100;
    entries.push(
      createHistoryEntry({
        tipo: "abono",
        titulo:
          nextDeuda <= 0
            ? "Deuda liquidada por completo"
            : "Abono parcial registrado",
        detalle: `Pagó ${formatCurrencyBs(delta)} · Saldo pendiente: ${formatCurrencyBs(
          nextDeuda
        )}`,
        monto_bs: delta,
      })
    );
  } else if (prevDeuda > 0 && nextDeuda === 0 && nextAbono === prevAbono) {
    entries.push(
      createHistoryEntry({
        tipo: "abono",
        titulo: "Marcado como pagado",
        detalle: `Deuda anterior de ${formatCurrencyBs(prevDeuda)} limpiada a 0 Bs`,
        monto_bs: prevDeuda,
      })
    );
  }

  if (
    String(prevItem.servicio || "").trim() !==
      String(nextItem.servicio || "").trim() ||
    Number(prevItem.precio_bs) !== Number(nextItem.precio_bs)
  ) {
    entries.push(
      createHistoryEntry({
        tipo: "edicion",
        titulo: "Ajuste de plan o precio",
        detalle: `${prevItem.servicio} (${formatCurrencyBs(
          prevItem.precio_bs
        )}) → ${nextItem.servicio} (${formatCurrencyBs(nextItem.precio_bs)})`,
      })
    );
  }

  return entries;
}

/**
 * Calcula las 4 Métricas Reales del Panel Superior en tiempo real según los registros filtrados
 */
export function computeRealTimeMetrics(records = []) {
  const todayISO = getTodayISO();

  let totalCobradoMesBs = 0;
  let deudaTotalBs = 0;
  let clientesConDeuda = 0;
  let clientesActivos = 0;
  let strictActivos = 0;
  let porVencerCount = 0;
  let vencidosCount = 0;
  let porRenovarSemana = 0;
  let renovadasEstaSemana = 0;

  for (const item of records) {
    // Estado semáforo
    if (item.status === "active") {
      strictActivos++;
      clientesActivos++;
    } else if (item.status === "expiring") {
      porVencerCount++;
      clientesActivos++;
    } else {
      vencidosCount++;
    }

    // Renovaciones que vencen en los próximos 7 días (0..7 días)
    if (item.diasRestantes >= 0 && item.diasRestantes <= 7) {
      porRenovarSemana++;
    }

    // Deudas en la calle
    const deuda = Number(item.deuda_pendiente) || 0;
    if (deuda > 0) {
      deudaTotalBs += deuda;
      clientesConDeuda++;
    }

    // Ingresos reales cobrados en el mes actual + renovaciones completadas esta semana
    const history = Array.isArray(item.historial) ? item.historial : [];
    const paymentEntries = history.filter(
      (h) =>
        (h.tipo === "venta" ||
          h.tipo === "renovacion" ||
          h.tipo === "abono" ||
          h.tipo === "pago") &&
        Number(h.monto_bs) > 0
    );

    for (const h of history) {
      if (h.tipo === "renovacion" && isWithinPastDays(h.fecha, 7, todayISO)) {
        renovadasEstaSemana++;
      }
    }

    if (paymentEntries.length > 0) {
      for (const p of paymentEntries) {
        if (isCurrentMonthISO(p.fecha, todayISO)) {
          totalCobradoMesBs += Number(p.monto_bs) || 0;
        }
      }
    } else {
      // Compatibilidad con ventas registradas antes de tener bitácora detallada
      const payDate = item.ultimo_pago_fecha || item.fecha_inicio;
      if (isCurrentMonthISO(payDate, todayISO)) {
        const collected =
          item.ultimo_pago_monto !== undefined && item.ultimo_pago_monto !== null
            ? Number(item.ultimo_pago_monto)
            : Number(item.monto_abonado) || 0;
        totalCobradoMesBs += Math.max(0, collected);
      }
    }
  }

  return {
    totalCount: records.length,
    totalCobradoMesBs: Math.round(totalCobradoMesBs * 100) / 100,
    deudaTotalBs: Math.round(deudaTotalBs * 100) / 100,
    clientesConDeuda,
    clientesActivos,
    strictActivos,
    porVencerCount,
    vencidosCount,
    porRenovarSemana,
    renovadasEstaSemana,
  };
}

function cleanWhatsAppLineText(str) {
  return String(str || "")
    .replace(/\*/g, "")
    .replace(/^[\s•\-–—_]+/, "")
    .trim();
}

/**
 * Extrae { cliente, servicio, precio_bs } de un mensaje de pedido pegado desde WhatsApp.
 */
export function parseWhatsAppOrderMessage(rawText) {
  if (!rawText || !String(rawText).trim()) {
    return { cliente: "", servicio: "", precio_bs: "" };
  }

  const text = String(rawText).replace(/\r\n/g, "\n");
  const lines = text.split("\n");

  let cliente = "";
  let servicio = "";
  let precioBs = "";

  for (const line of lines) {
    const cleanLine = line.replace(/\*/g, "").replace(/_/g, "").trim();
    const clientMatch = cleanLine.match(
      /(?:^|[^\wáéíóúñ])(?:cliente|nombre(?:\s+completo)?)\s*:\s*(.+)$/i
    );
    if (clientMatch && clientMatch[1]) {
      cliente = cleanWhatsAppLineText(clientMatch[1]);
      break;
    }
  }

  const stopHeaderRegex =
    /^(?:[^\wáéíóúñ]*)(?:cliente|nombre|total(?:\s+a\s+pagar)?|subtotal|monto(?:\s+total)?|a\s+pagar|m[eé]todo\s+de\s+pago|forma\s+de\s+pago|pago|datos|referencia|whatsapp|tel[eé]fono|celular|correo|email|fecha|nota|gracias|¡gracias)\s*(?::|$)/i;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].replace(/\*/g, "").replace(/_/g, "").trim();
    const detailMatch = rawLine.match(
      /(?:^|[^\wáéíóúñ])(?:detalle(?:s)?\s+del\s+pedido|resumen\s+del\s+pedido|pedido|servicio(?:s)?|plan(?:es)?)\s*:\s*(.*)$/i
    );

    if (detailMatch) {
      const items = [];
      const inlineContent = cleanWhatsAppLineText(detailMatch[1]);
      if (inlineContent) {
        items.push(inlineContent);
      }

      for (let j = i + 1; j < lines.length; j++) {
        const nextClean = lines[j].replace(/\*/g, "").replace(/_/g, "").trim();

        if (!nextClean) {
          if (items.length > 0) break;
          continue;
        }

        if (stopHeaderRegex.test(nextClean)) {
          break;
        }

        let itemText = cleanWhatsAppLineText(nextClean)
          .replace(
            /\s*[-–—:]\s*(?:\$\s*[\d.,]+(?:\s*\/\s*[\d.,]+\s*Bs\.?)?|[\d.,]+\s*Bs\.?|Bs\.?\s*[\d.,]+).*$/i,
            ""
          )
          .replace(
            /\s*\((?:\$\s*[\d.,]+|[\d.,]+\s*Bs\.?|Bs\.?\s*[\d.,]+)[^)]*\)\s*$/i,
            ""
          )
          .trim();

        if (itemText) {
          items.push(itemText);
        }
      }

      if (items.length > 0) {
        servicio = items.join(" + ");
        break;
      }
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const cleanLine = lines[i].replace(/\*/g, "").replace(/_/g, "").trim();
    const totalHeaderMatch = cleanLine.match(
      /(?:^|[^\wáéíóúñ])(?:total\s+a\s+pagar|monto\s+a\s+pagar|total(?:\s+en\s+bs)?|monto\s+total)\s*:\s*(.*)$/i
    );

    if (totalHeaderMatch) {
      const candidateZone = [
        totalHeaderMatch[1] || "",
        lines[i + 1] ? lines[i + 1].replace(/\*/g, "").trim() : "",
      ].join(" ");

      const bsAfterMatch = candidateZone.match(/([\d.,]+)\s*Bs\.?\b/i);
      const bsBeforeMatch = candidateZone.match(/\bBs\.?\s*([\d.,]+)/i);
      const fallbackNumMatch = (totalHeaderMatch[1] || "").match(/([\d.,]+)/);

      const rawAmount =
        bsAfterMatch?.[1] || bsBeforeMatch?.[1] || fallbackNumMatch?.[1] || "";

      if (rawAmount) {
        const parsed = parseAmountBs(rawAmount);
        if (parsed > 0) {
          precioBs = String(parsed);
          break;
        }
      }
    }
  }

  if (!precioBs) {
    const allBsMatches = [...text.matchAll(/([\d.,]+)\s*Bs\.?\b/gi)];
    if (allBsMatches.length > 0) {
      const lastMatch = allBsMatches[allBsMatches.length - 1][1];
      const parsed = parseAmountBs(lastMatch);
      if (parsed > 0) {
        precioBs = String(parsed);
      }
    }
  }

  return {
    cliente,
    servicio,
    precio_bs: precioBs,
  };
}

/**
 * Normaliza texto para búsquedas sin acentos ni mayúsculas
 */
export function normalizeSearchText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
