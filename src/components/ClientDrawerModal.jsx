import React, { useState, useMemo, useEffect } from "react";
import {
  X,
  Sparkles,
  ClipboardPaste,
  Check,
  Save,
  PlusCircle,
  AlertTriangle,
  History,
  FileEdit,
  MessageCircle,
  Coins,
  ArrowRightLeft,
  RotateCw,
  StickyNote,
  Send,
} from "lucide-react";
import { DURATION_OPTIONS } from "../config.js";
import {
  addDaysISO,
  buildWhatsAppDebtUrl,
  calculateSubscriptionStatus,
  checkMotherAccountQuotaAlert,
  createHistoryEntry,
  diffDaysISO,
  formatCurrencyBs,
  formatDateDisplay,
  getTodayISO,
  normalizeVenezuelanPhone,
  parseAmountBs,
  parseWhatsAppOrderMessage,
} from "../utils/formatters.js";

export default function ClientDrawerModal({
  isOpen,
  mode = "create", // "create" | "edit"
  initialTab = "form", // "form" | "history"
  client = null,
  prefill = null,
  catalog = [],
  motherAccounts = [],
  onClose,
  onSaveCreate,
  onSaveEdit,
  onQuickAddHistoryNote,
  isSubmitting,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  // Pegado rápido WhatsApp (modo create)
  const [rawWhatsAppText, setRawWhatsAppText] = useState("");
  const [pasteFeedback, setPasteFeedback] = useState(null);

  // Campos completos del registro
  const [cliente, setCliente] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [servicio, setServicio] = useState("");
  const [correoCuenta, setCorreoCuenta] = useState("");
  const [pinPerfil, setPinPerfil] = useState("");
  const [precioBs, setPrecioBs] = useState("");
  const [referencia, setReferencia] = useState("");
  const [paymentMode, setPaymentMode] = useState("full"); // "full" | "debt"
  const [montoAbonado, setMontoAbonado] = useState("");
  const [deudaPendiente, setDeudaPendiente] = useState("0");
  const [fechaInicio, setFechaInicio] = useState(getTodayISO);
  const [diasDuracion, setDiasDuracion] = useState(30);
  const [fechaVencimiento, setFechaVencimiento] = useState(() =>
    addDaysISO(getTodayISO(), 30)
  );
  const [proveedor, setProveedor] = useState("");
  const [notas, setNotas] = useState("");
  const [formError, setFormError] = useState("");

  // Nota rápida en Bitácora
  const [manualNote, setManualNote] = useState("");
  const [quickAbonoInput, setQuickAbonoInput] = useState("");

  useEffect(() => {
    setActiveTab(initialTab || "form");
    setFormError("");
    setPasteFeedback(null);
    setRawWhatsAppText("");
    setManualNote("");
    setQuickAbonoInput("");

    if (mode === "edit" && client) {
      setCliente(client.cliente || "");
      setWhatsapp(client.whatsapp || "");
      setServicio(client.servicio || "");
      setCorreoCuenta(client.correo_cuenta || "");
      setPinPerfil(client.pin_perfil || "");
      setPrecioBs(String(client.precio_bs ?? 0));
      setReferencia(client.referencia || "");
      const hasDebt = Number(client.deuda_pendiente) > 0;
      setPaymentMode(hasDebt ? "debt" : "full");
      setMontoAbonado(String(client.monto_abonado ?? client.precio_bs ?? 0));
      setDeudaPendiente(String(client.deuda_pendiente ?? 0));
      const start = client.fecha_inicio || getTodayISO();
      const dur = Number(client.dias_duracion) || 30;
      const end = client.fecha_vencimiento || addDaysISO(start, dur);
      setFechaInicio(start);
      setDiasDuracion(dur);
      setFechaVencimiento(end);
      setProveedor(client.proveedor || "");
      setNotas(client.notas || "");
    } else {
      const today = getTodayISO();
      setCliente("");
      setWhatsapp("");
      setServicio(prefill?.servicio || "");
      setCorreoCuenta(prefill?.correo_cuenta || "");
      setPinPerfil("");
      setPrecioBs(prefill?.precio_bs ? String(prefill.precio_bs) : "");
      setReferencia(prefill?.referencia || "");
      setPaymentMode("full");
      setMontoAbonado(prefill?.precio_bs ? String(prefill.precio_bs) : "");
      setDeudaPendiente("0");
      const dur = Number(prefill?.dias_duracion) || 30;
      setFechaInicio(today);
      setDiasDuracion(dur);
      setFechaVencimiento(addDaysISO(today, dur));
      setProveedor(prefill?.proveedor || "");
      setNotas("");
    }
  }, [isOpen, mode, client, prefill, initialTab]);

  const normalizedPhonePreview = useMemo(
    () => normalizeVenezuelanPhone(whatsapp),
    [whatsapp]
  );

  // Alerta Anti-Sobreventa en vivo al escribir o elegir correo madre
  const quotaAlert = useMemo(
    () =>
      checkMotherAccountQuotaAlert(
        correoCuenta,
        motherAccounts,
        mode === "edit" ? client?.id : null,
        servicio,
        catalog
      ),
    [correoCuenta, motherAccounts, mode, client, servicio, catalog]
  );

  // Cuentas madre sugeridas con cupos libres para este servicio
  const suggestedMothers = useMemo(() => {
    if (!servicio.trim()) return motherAccounts.slice(0, 5);
    const sLower = servicio.toLowerCase();
    const matching = motherAccounts.filter(
      (m) =>
        !m.isFull &&
        m.servicios.some(
          (sv) =>
            sLower.includes(sv.toLowerCase()) ||
            sv.toLowerCase().includes(sLower)
        )
    );
    return matching.length > 0
      ? matching.slice(0, 4)
      : motherAccounts.filter((m) => !m.isFull).slice(0, 4);
  }, [motherAccounts, servicio]);

  const expirationPreview = useMemo(
    () =>
      calculateSubscriptionStatus(fechaInicio, diasDuracion, fechaVencimiento),
    [fechaInicio, diasDuracion, fechaVencimiento]
  );

  if (!isOpen) return null;

  const handlePriceChange = (val) => {
    setPrecioBs(val);
    const numPrice = parseAmountBs(val);
    if (paymentMode === "full") {
      setMontoAbonado(String(numPrice));
      setDeudaPendiente("0");
    } else {
      const currentAbono = parseAmountBs(montoAbonado);
      const nextDeuda = Math.max(
        0,
        Math.round((numPrice - currentAbono) * 100) / 100
      );
      setDeudaPendiente(String(nextDeuda));
    }
  };

  const handleAbonoChange = (val) => {
    setMontoAbonado(val);
    const numPrice = parseAmountBs(precioBs);
    const numAbono = parseAmountBs(val);
    const nextDeuda = Math.max(
      0,
      Math.round((numPrice - numAbono) * 100) / 100
    );
    setDeudaPendiente(String(nextDeuda));
  };

  const handleDeudaChange = (val) => {
    setDeudaPendiente(val);
    const numPrice = parseAmountBs(precioBs);
    const numDeuda = parseAmountBs(val);
    const nextAbono = Math.max(
      0,
      Math.round((numPrice - numDeuda) * 100) / 100
    );
    setMontoAbonado(String(nextAbono));
  };

  const handleSwitchPaymentMode = (nextMode) => {
    setPaymentMode(nextMode);
    const numPrice = parseAmountBs(precioBs);
    if (nextMode === "full") {
      setMontoAbonado(String(numPrice));
      setDeudaPendiente("0");
    }
  };

  const handleStartDateChange = (nextStart) => {
    setFechaInicio(nextStart);
    if (nextStart) {
      setFechaVencimiento(addDaysISO(nextStart, diasDuracion));
    }
  };

  const handleDurationPreset = (days) => {
    setDiasDuracion(days);
    setFechaVencimiento(addDaysISO(fechaInicio || getTodayISO(), days));
  };

  const handleEndDateChange = (nextEnd) => {
    setFechaVencimiento(nextEnd);
    if (nextEnd && fechaInicio) {
      const diff = diffDaysISO(fechaInicio, nextEnd);
      if (diff > 0) {
        setDiasDuracion(diff);
      }
    }
  };

  const handleSelectCatalogPlan = (catItem) => {
    const currentParts = servicio
      .split("+")
      .map((s) => s.trim())
      .filter(Boolean);

    // Si el ítem del catálogo ya es un combo (contiene "+"), seleccionarlo directo
    if (catItem.nombre.includes("+")) {
      setServicio(catItem.nombre);
      handlePriceChange(String(catItem.precio_bs));
      if (catItem.referencia_usd && !referencia) {
        setReferencia(catItem.referencia_usd);
      }
      if (catItem.duracion_dias) {
        handleDurationPreset(catItem.duracion_dias);
      }
      return;
    }

    const exists = currentParts.some(
      (p) => p.toLowerCase() === catItem.nombre.toLowerCase()
    );

    let nextParts;
    if (exists) {
      nextParts = currentParts.filter(
        (p) => p.toLowerCase() !== catItem.nombre.toLowerCase()
      );
    } else {
      nextParts = [...currentParts, catItem.nombre];
    }

    const nextServiceStr = nextParts.join(" + ");
    setServicio(nextServiceStr);

    // Buscar si la combinación exacta existe en el catálogo o sumar precios base en modo creación
    const exactMatch = catalog.find(
      (c) => c.nombre.toLowerCase() === nextServiceStr.toLowerCase()
    );
    if (exactMatch) {
      handlePriceChange(String(exactMatch.precio_bs));
      if (exactMatch.referencia_usd) setReferencia(exactMatch.referencia_usd);
      if (exactMatch.duracion_dias) handleDurationPreset(exactMatch.duracion_dias);
    } else if (mode === "create" || !parseAmountBs(precioBs)) {
      const sumBs = nextParts.reduce((acc, partName) => {
        const found = catalog.find(
          (c) => c.nombre.toLowerCase() === partName.toLowerCase()
        );
        return acc + (found ? Number(found.precio_bs) || 0 : 0);
      }, 0);
      if (sumBs > 0) {
        handlePriceChange(String(sumBs));
      }
      if (nextParts.length === 1 && catItem.duracion_dias) {
        handleDurationPreset(catItem.duracion_dias);
      }
      if (nextParts.length === 1 && catItem.referencia_usd && !referencia) {
        setReferencia(catItem.referencia_usd);
      }
    }
  };

  const handleReadClipboard = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        setRawWhatsAppText(clipText);
        setPasteFeedback(null);
      }
    } catch {
      setPasteFeedback({
        type: "warn",
        text: "Mantén presionado el cuadro para pegar manualmente.",
      });
    }
  };

  const handleAutocomplete = () => {
    if (!rawWhatsAppText.trim()) {
      setPasteFeedback({
        type: "warn",
        text: "Pega primero el mensaje del pedido de WhatsApp.",
      });
      return;
    }

    const extracted = parseWhatsAppOrderMessage(rawWhatsAppText);
    const found = [];

    if (extracted.cliente) {
      setCliente(extracted.cliente);
      found.push("nombre");
    }
    if (extracted.servicio) {
      setServicio(extracted.servicio);
      found.push("servicio");
    }
    if (extracted.precio_bs) {
      handlePriceChange(extracted.precio_bs);
      found.push("monto en Bs");
    }

    if (found.length > 0) {
      setPasteFeedback({
        type: "ok",
        text: `Autocompletado: ${found.join(", ")}.`,
      });
    } else {
      setPasteFeedback({
        type: "warn",
        text: "No se detectaron etiquetas de pedido estándar.",
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!cliente.trim()) {
      setFormError("Ingresa el nombre del cliente.");
      return;
    }
    if (!servicio.trim()) {
      setFormError("Indica el servicio o combo contratado.");
      return;
    }

    const totalBs = parseAmountBs(precioBs);
    const abonadoBs =
      paymentMode === "full" ? totalBs : parseAmountBs(montoAbonado);
    const deudaBs =
      paymentMode === "full" ? 0 : parseAmountBs(deudaPendiente);

    const payload = {
      cliente: cliente.trim(),
      whatsapp: normalizeVenezuelanPhone(whatsapp),
      servicio: servicio.trim(),
      correo_cuenta: correoCuenta.trim(),
      pin_perfil: pinPerfil.trim(),
      precio_bs: totalBs,
      referencia: referencia.trim(),
      monto_abonado: abonadoBs,
      deuda_pendiente: deudaBs,
      fecha_inicio: fechaInicio || getTodayISO(),
      dias_duracion: Number(diasDuracion) || 30,
      fecha_vencimiento:
        fechaVencimiento || addDaysISO(fechaInicio || getTodayISO(), diasDuracion),
      proveedor: proveedor.trim(),
      notas: notas.trim(),
    };

    if (mode === "edit" && client) {
      await onSaveEdit(client, payload);
    } else {
      await onSaveCreate(payload);
    }
  };

  const handleAddManualBitacoraNote = async (e) => {
    e.preventDefault();
    if (!manualNote.trim() || !client) return;
    const entry = createHistoryEntry({
      tipo: "nota",
      titulo: "Nota en bitácora",
      detalle: manualNote.trim(),
    });
    await onQuickAddHistoryNote(client, entry);
    setManualNote("");
  };

  const handleQuickRegisterAbono = async (e) => {
    e.preventDefault();
    if (!client) return;
    const delta = parseAmountBs(quickAbonoInput);
    if (delta <= 0) return;

    const nextAbonado = Math.round(((Number(client.monto_abonado) || 0) + delta) * 100) / 100;
    const nextDeuda = Math.max(
      0,
      Math.round(((Number(client.precio_bs) || 0) - nextAbonado) * 100) / 100
    );

    await onSaveEdit(
      client,
      {
        ...client,
        monto_abonado: nextAbonado,
        deuda_pendiente: nextDeuda,
        ultimo_pago_fecha: getTodayISO(),
      },
      { keepOpenOnHistory: true }
    );
    setQuickAbonoInput("");
  };

  const activeCatalogNames = new Set(
    servicio
      .split("+")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );

  const visibleCatalog = catalog.filter((c) => c.activo !== false);
  const historyList = Array.isArray(client?.historial) ? client.historial : [];
  const currentDeudaNum =
    paymentMode === "full" ? 0 : parseAmountBs(deudaPendiente);

  const debtWaUrl =
    client && currentDeudaNum > 0
      ? buildWhatsAppDebtUrl({
          cliente,
          whatsapp,
          servicio,
          precio_bs: parseAmountBs(precioBs),
          monto_abonado: parseAmountBs(montoAbonado),
          deuda_pendiente: currentDeudaNum,
        })
      : "";

  return (
    <div
      className="modal-backdrop modal-drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        className="drawer-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-modal-title"
      >
        <div className="modal-handle" aria-hidden="true" />

        <div className="modal-header">
          <div>
            <h2 id="drawer-modal-title" className="modal-title">
              {mode === "edit"
                ? `Editar: ${client?.cliente || "Registro"}`
                : "Nueva Venta"}
            </h2>
            <p className="modal-subtitle">
              {mode === "edit"
                ? "Edición completa en vivo sincronizada con Google Sheets"
                : "Registra suscripción, cupo madre y estado de cobro"}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar panel"
          >
            <X size={20} />
          </button>
        </div>

        {/* Pestañas internas en modo Edición: Formulario vs Bitácora */}
        {mode === "edit" && client && (
          <div className="drawer-tabs">
            <button
              type="button"
              className={`drawer-tab ${activeTab === "form" ? "active" : ""}`}
              onClick={() => setActiveTab("form")}
            >
              <FileEdit size={15} />
              <span>Datos y Cobranza</span>
            </button>
            <button
              type="button"
              className={`drawer-tab ${
                activeTab === "history" ? "active" : ""
              }`}
              onClick={() => setActiveTab("history")}
            >
              <History size={15} />
              <span>Bitácora e Historial</span>
              <span className="tab-count">{historyList.length}</span>
            </button>
          </div>
        )}

        <div className="modal-body">
          {mode === "edit" && activeTab === "history" && client ? (
            /* =====================================================
               VISTA DE BITÁCORA / HISTORIAL DE PAGOS Y MIGRACIONES
               ===================================================== */
            <div className="bitacora-section">
              {Number(client.deuda_pendiente) > 0 && (
                <form
                  onSubmit={handleQuickRegisterAbono}
                  className="quick-abono-box"
                >
                  <div className="quick-abono-top">
                    <span className="debt-amount">
                      Saldo pendiente:{" "}
                      {formatCurrencyBs(client.deuda_pendiente)}
                    </span>
                    <button
                      type="button"
                      className="btn-liquidar-mini"
                      disabled={isSubmitting}
                      onClick={() =>
                        onSaveEdit(
                          client,
                          {
                            ...client,
                            monto_abonado: client.precio_bs,
                            deuda_pendiente: 0,
                            ultimo_pago_fecha: getTodayISO(),
                          },
                          { keepOpenOnHistory: true }
                        )
                      }
                    >
                      <Check size={13} /> Liquidar todo
                    </button>
                  </div>
                  <div className="quick-abono-row">
                    <input
                      type="text"
                      inputMode="decimal"
                      className="form-input mono"
                      placeholder="Registrar nuevo abono en Bs..."
                      value={quickAbonoInput}
                      onChange={(e) => setQuickAbonoInput(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="btn-primary btn-compact"
                      disabled={isSubmitting || !quickAbonoInput.trim()}
                    >
                      + Abonar
                    </button>
                  </div>
                </form>
              )}

              <form
                onSubmit={handleAddManualBitacoraNote}
                className="bitacora-note-form"
              >
                <input
                  type="text"
                  className="form-input"
                  placeholder="Agregar nota (ej. Migrado de correo por garantía)..."
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn-secondary btn-compact"
                  disabled={isSubmitting || !manualNote.trim()}
                >
                  <Send size={14} />
                  <span>Anotar</span>
                </button>
              </form>

              {historyList.length === 0 ? (
                <div className="bitacora-empty">
                  <History size={28} className="cyan-text" />
                  <p>
                    Aún no hay movimientos en la bitácora de este cliente. Las
                    renovaciones, abonos parciales y cambios de correo se
                    guardarán aquí automáticamente.
                  </p>
                  <div className="bitacora-baseline">
                    <span>Registro base:</span>{" "}
                    <strong>
                      Inicio {formatDateDisplay(client.fecha_inicio)} · Vence{" "}
                      {client.fechaVencimientoDisplay}
                    </strong>
                  </div>
                </div>
              ) : (
                <div className="bitacora-timeline">
                  {historyList.map((entry, idx) => (
                    <div
                      key={entry.id || idx}
                      className={`timeline-item tl-${entry.tipo || "nota"}`}
                    >
                      <div className="tl-icon">
                        {entry.tipo === "renovacion" ? (
                          <RotateCw size={14} />
                        ) : entry.tipo === "abono" ? (
                          <Coins size={14} />
                        ) : entry.tipo === "migracion" ? (
                          <ArrowRightLeft size={14} />
                        ) : (
                          <StickyNote size={14} />
                        )}
                      </div>
                      <div className="tl-content">
                        <div className="tl-header">
                          <span className="tl-title">
                            {entry.titulo || "Movimiento"}
                          </span>
                          <span className="tl-date mono">
                            {formatDateDisplay(entry.fecha)}
                            {entry.hora ? ` · ${entry.hora}` : ""}
                          </span>
                        </div>
                        {entry.detalle && (
                          <p className="tl-detail">{entry.detalle}</p>
                        )}
                        {Number(entry.monto_bs) > 0 && (
                          <span className="tl-money mono">
                            +{formatCurrencyBs(entry.monto_bs)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* =====================================================
               FORMULARIO COMPLETO DE CREACIÓN / EDICIÓN EN VIVO
               ===================================================== */
            <>
              {mode === "create" && (
                <div className="quick-paste-card">
                  <div className="quick-paste-header">
                    <div className="quick-paste-title">
                      <Sparkles size={15} className="cyan-text" />
                      <span>Pegado rápido desde WhatsApp</span>
                      <span className="optional-tag">Opcional</span>
                    </div>
                    <button
                      type="button"
                      className="paste-clip-btn"
                      onClick={handleReadClipboard}
                    >
                      <ClipboardPaste size={13} />
                      <span>Pegar</span>
                    </button>
                  </div>

                  <textarea
                    className="quick-paste-textarea"
                    rows={2}
                    placeholder={
                      "Cliente: Juan Pérez\nDetalle del pedido: Netflix + Spotify\nTotal a pagar: 9300 Bs"
                    }
                    value={rawWhatsAppText}
                    onChange={(e) => {
                      setRawWhatsAppText(e.target.value);
                      if (pasteFeedback) setPasteFeedback(null);
                    }}
                  />

                  <div className="quick-paste-footer">
                    {pasteFeedback ? (
                      <span
                        className={`paste-feedback is-${pasteFeedback.type}`}
                      >
                        {pasteFeedback.type === "ok" && <Check size={13} />}
                        {pasteFeedback.text}
                      </span>
                    ) : (
                      <span className="paste-hint">
                        Extrae nombre, servicio y monto en Bs
                      </span>
                    )}

                    <button
                      type="button"
                      className="btn-autocomplete"
                      onClick={handleAutocomplete}
                    >
                      <Sparkles size={14} />
                      <span>Autocompletar</span>
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="sale-form">
                {formError && <div className="form-alert">{formError}</div>}

                {/* 1. Cliente y WhatsApp */}
                <div className="form-row-2">
                  <div className="form-group">
                    <label htmlFor="field-cliente" className="form-label">
                      Nombre del cliente *
                    </label>
                    <input
                      id="field-cliente"
                      type="text"
                      className="form-input"
                      placeholder="Ej. Carlos Mendoza"
                      value={cliente}
                      onChange={(e) => setCliente(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <div className="label-row">
                      <label htmlFor="field-whatsapp" className="form-label">
                        Teléfono / WhatsApp
                      </label>
                      {normalizedPhonePreview && (
                        <span className="phone-preview">
                          +{normalizedPhonePreview}
                        </span>
                      )}
                    </div>
                    <input
                      id="field-whatsapp"
                      type="tel"
                      inputMode="tel"
                      className="form-input mono"
                      placeholder="04141234567"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      onBlur={() => {
                        if (whatsapp.trim()) {
                          setWhatsapp(normalizeVenezuelanPhone(whatsapp));
                        }
                      }}
                    />
                  </div>
                </div>

                {/* 2. Servicio / Combo conectado al Catálogo */}
                <div className="form-group">
                  <label htmlFor="field-servicio" className="form-label">
                    Servicio / Combo contratado *
                  </label>
                  <div className="input-with-clear">
                    <input
                      id="field-servicio"
                      type="text"
                      className="form-input"
                      placeholder="Selecciona del catálogo o escribe..."
                      value={servicio}
                      onChange={(e) => setServicio(e.target.value)}
                      required
                    />
                    {servicio && (
                      <button
                        type="button"
                        className="inline-clear-btn"
                        onClick={() => setServicio("")}
                        aria-label="Limpiar servicio"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>

                  <div className="plans-chips">
                    {visibleCatalog.map((cat) => {
                      const isSelected =
                        servicio.trim().toLowerCase() ===
                          cat.nombre.toLowerCase() ||
                        (!cat.nombre.includes("+") &&
                          activeCatalogNames.has(cat.nombre.toLowerCase()));
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          className={`plan-chip ${
                            isSelected ? "selected" : ""
                          }`}
                          onClick={() => handleSelectCatalogPlan(cat)}
                          title={`${cat.nombre} · ${formatCurrencyBs(
                            cat.precio_bs
                          )}`}
                        >
                          <span>{cat.nombre}</span>
                          <span className="chip-price">
                            {cat.precio_bs} Bs
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Correo de Cuenta Madre (con Alerta Anti-Sobreventa) + PIN/Perfil */}
                <div className="form-group">
                  <div className="label-row">
                    <label htmlFor="field-correo" className="form-label">
                      Correo de la cuenta asignada (Cuenta Madre)
                    </label>
                  </div>
                  <input
                    id="field-correo"
                    type="text"
                    list="drawer-mother-emails"
                    className={`form-input ${
                      quotaAlert?.severity === "full" ? "input-warn-full" : ""
                    }`}
                    placeholder="Ej. netflix01@novastream.com"
                    value={correoCuenta}
                    onChange={(e) => setCorreoCuenta(e.target.value)}
                  />
                  <datalist id="drawer-mother-emails">
                    {motherAccounts.map((m) => (
                      <option
                        key={m.key}
                        value={m.correo}
                      >{`${m.servicio} — ${m.ocupados}/${m.cupos_max} ocupados`}</option>
                    ))}
                  </datalist>

                  {quotaAlert && (
                    <div
                      className={`quota-alert-banner is-${quotaAlert.severity}`}
                    >
                      <AlertTriangle size={16} />
                      <div>
                        <strong>
                          {quotaAlert.severity === "full"
                            ? "Alerta Anti-sobreventa:"
                            : "Aviso de cupo:"}
                        </strong>{" "}
                        {quotaAlert.message}
                        {quotaAlert.vencidosEnCuenta > 0 && (
                          <span>
                            {" "}
                            ({quotaAlert.vencidosEnCuenta} vencido en ese correo
                            podría liberarse).
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {suggestedMothers.length > 0 && (
                    <div className="mother-suggestions">
                      <span className="sug-label">Cuentas con cupo:</span>
                      {suggestedMothers.map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          className={`sug-chip ${
                            correoCuenta.toLowerCase() === m.key ? "active" : ""
                          }`}
                          onClick={() => {
                            setCorreoCuenta(m.correo);
                            if (m.proveedor && !proveedor) {
                              setProveedor(m.proveedor);
                            }
                          }}
                        >
                          {m.correo} ({m.ocupados}/{m.cupos_max})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label htmlFor="field-pin" className="form-label">
                      Contraseña / Perfil / PIN
                    </label>
                    <input
                      id="field-pin"
                      type="text"
                      className="form-input"
                      placeholder="Ej. Perfil 2 · PIN 4422"
                      value={pinPerfil}
                      onChange={(e) => setPinPerfil(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="field-proveedor" className="form-label">
                      Proveedor
                    </label>
                    <input
                      id="field-proveedor"
                      type="text"
                      className="form-input"
                      placeholder="Ej. Propio / Mayorista"
                      value={proveedor}
                      onChange={(e) => setProveedor(e.target.value)}
                    />
                  </div>
                </div>

                {/* 4. Precio Cobrado, Referencia y Control de Deuda / Abono */}
                <div className="finance-box">
                  <div className="form-row-2">
                    <div className="form-group">
                      <label htmlFor="field-precio" className="form-label">
                        Precio cobrado (Bs)
                      </label>
                      <input
                        id="field-precio"
                        type="text"
                        inputMode="decimal"
                        className="form-input mono"
                        placeholder="0"
                        value={precioBs}
                        onChange={(e) => handlePriceChange(e.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="field-ref" className="form-label">
                        Referencia interna / Pago
                      </label>
                      <input
                        id="field-ref"
                        type="text"
                        className="form-input"
                        placeholder="Ej. $3.50 o Ref #8931"
                        value={referencia}
                        onChange={(e) => setReferencia(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="payment-mode-switch">
                    <button
                      type="button"
                      className={`pm-btn ${
                        paymentMode === "full" ? "active-full" : ""
                      }`}
                      onClick={() => handleSwitchPaymentMode("full")}
                    >
                      <Check size={14} />
                      <span>Pagado completo (0 Bs deuda)</span>
                    </button>
                    <button
                      type="button"
                      className={`pm-btn ${
                        paymentMode === "debt" ? "active-debt" : ""
                      }`}
                      onClick={() => handleSwitchPaymentMode("debt")}
                    >
                      <Coins size={14} />
                      <span>Abono parcial / Con deuda</span>
                    </button>
                  </div>

                  {paymentMode === "debt" && (
                    <div className="debt-inputs-grid">
                      <div className="form-group">
                        <label htmlFor="field-abonado" className="form-label">
                          Monto abonado (Bs)
                        </label>
                        <input
                          id="field-abonado"
                          type="text"
                          inputMode="decimal"
                          className="form-input mono"
                          placeholder="0"
                          value={montoAbonado}
                          onChange={(e) => handleAbonoChange(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="field-deuda" className="form-label">
                          Deuda pendiente (Bs)
                        </label>
                        <input
                          id="field-deuda"
                          type="text"
                          inputMode="decimal"
                          className="form-input mono input-debt-highlight"
                          placeholder="0"
                          value={deudaPendiente}
                          onChange={(e) => handleDeudaChange(e.target.value)}
                        />
                      </div>

                      {mode === "edit" &&
                        currentDeudaNum > 0 &&
                        whatsapp.trim() && (
                          <a
                            href={debtWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-collect-debt full-span"
                          >
                            <MessageCircle size={15} />
                            <span>
                              Enviar cobro de{" "}
                              {formatCurrencyBs(currentDeudaNum)} por WhatsApp
                            </span>
                          </a>
                        )}
                    </div>
                  )}
                </div>

                {/* 5. Fechas de Inicio, Vencimiento editable y Duración */}
                <div className="form-row-2">
                  <div className="form-group">
                    <label htmlFor="field-fecha-inicio" className="form-label">
                      Fecha de inicio
                    </label>
                    <input
                      id="field-fecha-inicio"
                      type="date"
                      className="form-input mono"
                      value={fechaInicio}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="field-fecha-venc" className="form-label">
                      Fecha de vencimiento
                    </label>
                    <input
                      id="field-fecha-venc"
                      type="date"
                      className="form-input mono"
                      value={fechaVencimiento}
                      onChange={(e) => handleEndDateChange(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <div className="label-row">
                    <span className="form-label">
                      Duración rápida ({diasDuracion} días)
                    </span>
                    <span className="expiry-preview">
                      Estado:{" "}
                      <strong>
                        {expirationPreview.statusLabel} (
                        {expirationPreview.remainingText})
                      </strong>
                    </span>
                  </div>
                  <div className="duration-grid">
                    {DURATION_OPTIONS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        className={`duration-btn ${
                          Number(diasDuracion) === days ? "active" : ""
                        }`}
                        onClick={() => handleDurationPreset(days)}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6. Notas */}
                <div className="form-group">
                  <label htmlFor="field-notas" className="form-label">
                    Notas internas / Garantía
                  </label>
                  <textarea
                    id="field-notas"
                    rows={2}
                    className="form-textarea"
                    placeholder="Observaciones, recordatorios o notas de soporte..."
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                  />
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={onClose}
                    disabled={isSubmitting}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={isSubmitting}
                  >
                    {mode === "edit" ? (
                      <>
                        <Save size={18} />
                        <span>
                          {isSubmitting ? "Guardando..." : "Guardar Cambios"}
                        </span>
                      </>
                    ) : (
                      <>
                        <PlusCircle size={18} />
                        <span>
                          {isSubmitting ? "Guardando..." : "Guardar Venta"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
