/**
 * NOVASTREAM Control — Google Apps Script Backend v2.0
 * Auto-migra columnas en "Hoja 1" sin borrar clientes existentes
 * y gestiona las pestañas "Catalogo" y "CuentasMadre".
 */

const CLIENT_HEADERS = [
  "id",
  "cliente",
  "whatsapp",
  "servicio",
  "cuenta_asignada",
  "fecha_inicio",
  "dias_duracion",
  "precio_bs",
  "correo_cuenta",
  "pin_perfil",
  "referencia",
  "monto_abonado",
  "deuda_pendiente",
  "fecha_vencimiento",
  "proveedor",
  "notas",
  "ultimo_pago_fecha",
  "ultimo_pago_monto",
  "historial_json",
];

const CATALOG_HEADERS = [
  "id",
  "nombre",
  "categoria",
  "precio_bs",
  "referencia_usd",
  "duracion_dias",
  "cupos_cuenta_madre",
  "activo",
];

const MOTHER_HEADERS = [
  "correo",
  "servicio",
  "cupos_max",
  "clave_maestra",
  "proveedor",
  "notas",
];

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function ensureSheetWithHeaders(sheetName, expectedHeaders, fallbackFirst) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet && fallbackFirst) {
    sheet = ss.getSheets()[0];
  }
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  const lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    return { sheet, headers: expectedHeaders };
  }

  const currentHeaders = sheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map((h) => String(h).trim());

  const missing = expectedHeaders.filter((h) => !currentHeaders.includes(h));
  if (missing.length > 0) {
    sheet
      .getRange(1, currentHeaders.length + 1, 1, missing.length)
      .setValues([missing]);
    return { sheet, headers: currentHeaders.concat(missing) };
  }

  return { sheet, headers: currentHeaders };
}

function readSheetObjects(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const tz = Session.getScriptTimeZone();
  const headers = values[0].map((h) => String(h).trim());
  const list = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every((c) => c === "" || c === null)) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      if (!h) return;
      let val = row[idx];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, tz, "yyyy-MM-dd");
      }
      obj[h] = val;
    });
    list.push(obj);
  }
  return list;
}

function writeRowByHeaders(sheet, rowIndex, headers, existingRow, patch) {
  const updated = headers.map((h, idx) => {
    if (Object.prototype.hasOwnProperty.call(patch, h) && patch[h] !== undefined) {
      return patch[h];
    }
    return existingRow ? existingRow[idx] : "";
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([updated]);
}

function doGet() {
  try {
    const { sheet: clientSheet } = ensureSheetWithHeaders("Hoja 1", CLIENT_HEADERS, true);
    const { sheet: catalogSheet } = ensureSheetWithHeaders("Catalogo", CATALOG_HEADERS, false);
    const { sheet: motherSheet } = ensureSheetWithHeaders("CuentasMadre", MOTHER_HEADERS, false);

    return jsonResponse({
      status: "success",
      version: 2,
      records: readSheetObjects(clientSheet),
      catalog: readSheetObjects(catalogSheet),
      motherAccounts: readSheetObjects(motherSheet),
    });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.toString() });
  }
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents || "{}");
    const action = data.action || "create";

    if (action === "save_catalog") {
      const { sheet, headers } = ensureSheetWithHeaders("Catalogo", CATALOG_HEADERS, false);
      const items = Array.isArray(data.items) ? data.items : [];
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).clearContent();
      }
      if (items.length > 0) {
        const matrix = items.map((item) =>
          headers.map((h) => (item[h] !== undefined ? item[h] : ""))
        );
        sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
      }
      return jsonResponse({ status: "success", count: items.length, version: 2 });
    }

    if (action === "save_mother_account") {
      const { sheet, headers } = ensureSheetWithHeaders("CuentasMadre", MOTHER_HEADERS, false);
      const correoNorm = String(data.correo || "").trim().toLowerCase();
      if (!correoNorm) {
        return jsonResponse({ status: "error", message: "Correo requerido" });
      }
      const values = sheet.getDataRange().getValues();
      const correoIdx = headers.indexOf("correo");
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][correoIdx] || "").trim().toLowerCase() === correoNorm) {
          writeRowByHeaders(sheet, i + 1, headers, values[i], data);
          return jsonResponse({ status: "success", correo: correoNorm, version: 2 });
        }
      }
      writeRowByHeaders(sheet, values.length + 1, headers, null, data);
      return jsonResponse({ status: "success", correo: correoNorm, version: 2 });
    }

    const { sheet, headers } = ensureSheetWithHeaders("Hoja 1", CLIENT_HEADERS, true);
    const values = sheet.getDataRange().getValues();
    const idCol = headers.indexOf("id");

    if (action === "create") {
      const id = String(data.id || Utilities.getUuid());
      const correo = data.correo_cuenta || data.cuenta_asignada || "";
      const cuentaCombinada =
        data.cuenta_asignada ||
        [correo, data.pin_perfil].filter(Boolean).join(" · ");

      const rowObj = {
        id: id,
        cliente: data.cliente || "",
        whatsapp: String(data.whatsapp || ""),
        servicio: data.servicio || "",
        cuenta_asignada: cuentaCombinada,
        fecha_inicio: data.fecha_inicio || "",
        dias_duracion: Number(data.dias_duracion) || 30,
        precio_bs: Number(data.precio_bs) || 0,
        correo_cuenta: correo,
        pin_perfil: data.pin_perfil || "",
        referencia: data.referencia || "",
        monto_abonado:
          data.monto_abonado !== undefined
            ? Number(data.monto_abonado)
            : Number(data.precio_bs) || 0,
        deuda_pendiente:
          data.deuda_pendiente !== undefined ? Number(data.deuda_pendiente) : 0,
        fecha_vencimiento: data.fecha_vencimiento || "",
        proveedor: data.proveedor || "",
        notas: data.notas || "",
        ultimo_pago_fecha: data.ultimo_pago_fecha || data.fecha_inicio || "",
        ultimo_pago_monto:
          data.ultimo_pago_monto !== undefined
            ? Number(data.ultimo_pago_monto)
            : Number(data.monto_abonado ?? data.precio_bs) || 0,
        historial_json:
          typeof data.historial_json === "string"
            ? data.historial_json
            : JSON.stringify(data.historial || []),
      };

      writeRowByHeaders(sheet, values.length + 1, headers, null, rowObj);
      return jsonResponse({ status: "success", id: id, version: 2 });
    }

    if (action === "update" || action === "renew") {
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][idCol]) === String(data.id)) {
          const patch = Object.assign({}, data);
          delete patch.action;

          if (action === "renew" && data.nueva_fecha_inicio && !patch.fecha_inicio) {
            patch.fecha_inicio = data.nueva_fecha_inicio;
          }
          if (patch.historial && !patch.historial_json) {
            patch.historial_json = JSON.stringify(patch.historial);
          }
          delete patch.historial;
          delete patch.nueva_fecha_inicio;

          if (
            patch.correo_cuenta !== undefined ||
            patch.pin_perfil !== undefined
          ) {
            const cIdx = headers.indexOf("correo_cuenta");
            const pIdx = headers.indexOf("pin_perfil");
            const nextCorreo =
              patch.correo_cuenta !== undefined
                ? patch.correo_cuenta
                : values[i][cIdx] || "";
            const nextPin =
              patch.pin_perfil !== undefined
                ? patch.pin_perfil
                : values[i][pIdx] || "";
            patch.cuenta_asignada = [nextCorreo, nextPin]
              .filter(Boolean)
              .join(" · ");
          }

          writeRowByHeaders(sheet, i + 1, headers, values[i], patch);
          return jsonResponse({ status: "success", id: data.id, version: 2 });
        }
      }
      return jsonResponse({ status: "error", message: "ID no encontrado" });
    }

    if (action === "delete") {
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][idCol]) === String(data.id)) {
          sheet.deleteRow(i + 1);
          return jsonResponse({ status: "success", id: data.id, version: 2 });
        }
      }
      return jsonResponse({ status: "error", message: "ID no encontrado" });
    }

    return jsonResponse({ status: "error", message: "Acción no válida" });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.toString() });
  }
}
