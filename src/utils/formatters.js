import { STORE_URL } from "../config.js";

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
 * Normaliza cualquier fecha proveniente de inputs o Google Sheets a YYYY-MM-DD
 * evitando desfases de zona horaria (UTC vs GMT-4).
 */
export function normalizeDateISO(raw) {
  if (!raw) return getTodayISO();

  const str = String(raw).trim();

  // Caso 1: Formato exacto YYYY-MM-DD
  const isoPlainMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoPlainMatch) {
    const [, y, m, d] = isoPlainMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  // Caso 2: Formato DD/MM/YYYY o DD-MM-YYYY
  const latamMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (latamMatch) {
    const [, d, m, y] = latamMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  // Caso 3: Timestamp ISO completo de Google Sheets (ej. 2026-12-08T04:00:00.000Z)
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  return getTodayISO();
}

/**
 * Formatea YYYY-MM-DD a DD/MM/YYYY para lectura rápida
 */
export function formatDateDisplay(isoDate) {
  const normalized = normalizeDateISO(isoDate);
  const [y, m, d] = normalized.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Calcula fecha exacta de vencimiento, días restantes y estado de semáforo:
 * - Verde (active): > 3 días restantes
 * - Amarillo (expiring): 1 a 3 días restantes (<= 3 y > 0)
 * - Rojo (expired): 0 días o negativo (<= 0)
 */
export function calculateSubscriptionStatus(fechaInicioRaw, diasDuracionRaw) {
  const fechaInicio = normalizeDateISO(fechaInicioRaw);
  const diasDuracion = Math.max(0, Number.parseInt(diasDuracionRaw, 10) || 30);

  const [startY, startM, startD] = fechaInicio.split("-").map(Number);
  const startUTC = Date.UTC(startY, startM - 1, startD);
  const endUTC = startUTC + diasDuracion * MS_PER_DAY;

  const endObj = new Date(endUTC);
  const endY = endObj.getUTCFullYear();
  const endM = String(endObj.getUTCMonth() + 1).padStart(2, "0");
  const endD = String(endObj.getUTCDate()).padStart(2, "0");

  const fechaVencimientoISO = `${endY}-${endM}-${endD}`;
  const fechaVencimientoDisplay = `${endD}/${endM}/${endY}`;

  const now = new Date();
  const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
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
 * Convierte teléfonos venezolanos (ej. 04141234567, 0414-1234567, +58 0414 1234567)
 * automáticamente al formato internacional limpio: 584141234567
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
 * Construye el enlace de recordatorio de WhatsApp con mensaje codificado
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
 * Parsea montos en Bolívares aceptando formatos como:
 * "1.250,50", "1,250.50", "1.250", "450,50", "450.50", "450"
 */
export function parseAmountBs(raw) {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (!raw) return 0;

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
      // Formato 1.250,50 -> quitar puntos de miles, cambiar coma por punto decimal
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      // Formato 1,250.50 -> quitar comas de miles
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
      // Múltiples puntos -> separadores de miles (ej. 1.250.000)
      cleaned = cleaned.replace(/\./g, "");
    } else if (parts[1]?.length === 3) {
      // Exactamente 3 dígitos tras el único punto en Bs suele ser miles en es-VE (ej. 1.250 Bs)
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
 * Limpia asteriscos de formato WhatsApp, guiones iniciales y emojis decorativos sobrantes
 */
function cleanWhatsAppLineText(str) {
  return String(str || "")
    .replace(/\*/g, "")
    .replace(/^[\s•\-–—_]+/, "")
    .trim();
}

/**
 * Extrae únicamente { cliente, servicio, precio_bs } de un mensaje de pedido pegado desde WhatsApp.
 * Soporta formatos en una línea o multilínea con viñetas provenientes de la tienda NOVASTREAM.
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

  // 1. Extraer Cliente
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

  // 2. Extraer Detalle del pedido / Servicio (soporta línea directa y lista multilínea debajo)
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

      // Revisar líneas siguientes si forman parte del listado del pedido
      for (let j = i + 1; j < lines.length; j++) {
        const nextClean = lines[j].replace(/\*/g, "").replace(/_/g, "").trim();

        if (!nextClean) {
          if (items.length > 0) break;
          continue;
        }

        if (stopHeaderRegex.test(nextClean)) {
          break;
        }

        // Limpiar viñetas y precios individuales al final del ítem (ej. "• 1x Netflix - 150 Bs" -> "1x Netflix")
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

  // 3. Extraer Total a pagar en Bs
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

      // Priorizar monto explícitamente acompañado de "Bs" (evita tomar un monto en USD "$" si aparecen ambos)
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

  // Fallback para monto en Bs si no tenía etiqueta exacta "Total a pagar:" pero sí "xxx Bs" al final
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
