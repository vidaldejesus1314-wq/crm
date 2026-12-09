import React, { useState, useMemo } from "react";
import {
  X,
  Sparkles,
  ClipboardPaste,
  Check,
  PlusCircle,
} from "lucide-react";
import { DURATION_OPTIONS, NOVASTREAM_PLANS } from "../config";
import {
  calculateSubscriptionStatus,
  getTodayISO,
  normalizeVenezuelanPhone,
  parseWhatsAppOrderMessage,
} from "../utils/formatters";

export default function NewSaleModal({ isOpen, onClose, onSubmit, isSubmitting }) {
  const [rawWhatsAppText, setRawWhatsAppText] = useState("");
  const [pasteFeedback, setPasteFeedback] = useState(null);

  const [cliente, setCliente] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [servicio, setServicio] = useState("");
  const [cuentaAsignada, setCuentaAsignada] = useState("");
  const [fechaInicio, setFechaInicio] = useState(getTodayISO);
  const [diasDuracion, setDiasDuracion] = useState(30);
  const [precioBs, setPrecioBs] = useState("");
  const [formError, setFormError] = useState("");

  const normalizedPhonePreview = useMemo(
    () => normalizeVenezuelanPhone(whatsapp),
    [whatsapp]
  );

  const expirationPreview = useMemo(
    () => calculateSubscriptionStatus(fechaInicio, diasDuracion),
    [fechaInicio, diasDuracion]
  );

  if (!isOpen) return null;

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
        text: "Pega manualmente manteniendo presionado el cuadro de texto.",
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
    const foundFields = [];

    if (extracted.cliente) {
      setCliente(extracted.cliente);
      foundFields.push("nombre");
    }
    if (extracted.servicio) {
      setServicio(extracted.servicio);
      foundFields.push("servicio");
    }
    if (extracted.precio_bs) {
      setPrecioBs(extracted.precio_bs);
      foundFields.push("monto en Bs");
    }

    if (foundFields.length > 0) {
      setPasteFeedback({
        type: "ok",
        text: `Autocompletado: ${foundFields.join(", ")}.`,
      });
    } else {
      setPasteFeedback({
        type: "warn",
        text: "No se detectaron etiquetas (Cliente:, Detalle del pedido:, Total a pagar:).",
      });
    }
  };

  const handleTogglePlanChip = (plan) => {
    const currentParts = servicio
      .split("+")
      .map((s) => s.trim())
      .filter(Boolean);

    const exists = currentParts.some(
      (p) => p.toLowerCase() === plan.toLowerCase()
    );

    if (exists) {
      const filtered = currentParts.filter(
        (p) => p.toLowerCase() !== plan.toLowerCase()
      );
      setServicio(filtered.join(" + "));
    } else {
      setServicio([...currentParts, plan].join(" + "));
    }
  };

  const handlePhoneBlur = () => {
    if (whatsapp.trim()) {
      setWhatsapp(normalizeVenezuelanPhone(whatsapp));
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!cliente.trim()) {
      setFormError("Ingresa el nombre del cliente.");
      return;
    }
    if (!servicio.trim()) {
      setFormError("Indica el servicio o plan contratado.");
      return;
    }

    const finalPhone = normalizeVenezuelanPhone(whatsapp);

    await onSubmit({
      cliente: cliente.trim(),
      whatsapp: finalPhone,
      servicio: servicio.trim(),
      cuenta_asignada: cuentaAsignada.trim(),
      fecha_inicio: fechaInicio || getTodayISO(),
      dias_duracion: Number(diasDuracion) || 30,
      precio_bs: precioBs,
    });
  };

  const activePlanSet = new Set(
    servicio
      .split("+")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-new-sale-title"
      >
        <div className="modal-handle" aria-hidden="true" />

        <div className="modal-header">
          <div>
            <h2 id="modal-new-sale-title" className="modal-title">
              Nueva Venta
            </h2>
            <p className="modal-subtitle">
              Registra una suscripción en tiempo real
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Área opcional: Pegado rápido desde WhatsApp */}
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
              rows={3}
              placeholder={
                "Cliente: Juan Pérez\nDetalle del pedido: Netflix + Spotify\nTotal a pagar: 450 Bs"
              }
              value={rawWhatsAppText}
              onChange={(e) => {
                setRawWhatsAppText(e.target.value);
                if (pasteFeedback) setPasteFeedback(null);
              }}
            />

            <div className="quick-paste-footer">
              {pasteFeedback ? (
                <span className={`paste-feedback is-${pasteFeedback.type}`}>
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

          <form onSubmit={handleFormSubmit} className="sale-form">
            {formError && <div className="form-alert">{formError}</div>}

            <div className="form-group">
              <label htmlFor="field-cliente" className="form-label">
                Cliente *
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
                  WhatsApp
                </label>
                {normalizedPhonePreview && (
                  <span className="phone-preview">
                    wa.me/{normalizedPhonePreview}
                  </span>
                )}
              </div>
              <input
                id="field-whatsapp"
                type="tel"
                inputMode="tel"
                className="form-input mono"
                placeholder="Ej. 04141234567 → 584141234567"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                onBlur={handlePhoneBlur}
              />
            </div>

            <div className="form-group">
              <label htmlFor="field-servicio" className="form-label">
                Servicio / Plan *
              </label>
              <div className="input-with-clear">
                <input
                  id="field-servicio"
                  type="text"
                  className="form-input"
                  placeholder="Escribe o toca los planes abajo..."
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
              <div className="plans-chips" aria-label="Planes rápidos de NOVASTREAM">
                {NOVASTREAM_PLANS.map((plan) => {
                  const isSelected = activePlanSet.has(plan.toLowerCase());
                  return (
                    <button
                      key={plan}
                      type="button"
                      className={`plan-chip ${isSelected ? "selected" : ""}`}
                      onClick={() => handleTogglePlanChip(plan)}
                    >
                      {plan}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="field-cuenta" className="form-label">
                Cuenta o Perfil Asignado
              </label>
              <input
                id="field-cuenta"
                type="text"
                className="form-input"
                placeholder="Ej. soporte1@novastream.com · Perfil 3 (PIN 4422)"
                value={cuentaAsignada}
                onChange={(e) => setCuentaAsignada(e.target.value)}
              />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label htmlFor="field-fecha" className="form-label">
                  Fecha de inicio
                </label>
                <input
                  id="field-fecha"
                  type="date"
                  className="form-input mono"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="field-precio" className="form-label">
                  Precio (Bs)
                </label>
                <input
                  id="field-precio"
                  type="text"
                  inputMode="decimal"
                  className="form-input mono"
                  placeholder="0.00"
                  value={precioBs}
                  onChange={(e) => setPrecioBs(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <div className="label-row">
                <span className="form-label">Duración (días)</span>
                <span className="expiry-preview">
                  Vence: <strong>{expirationPreview.fechaVencimientoDisplay}</strong>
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
                    onClick={() => setDiasDuracion(days)}
                  >
                    {days}d
                  </button>
                ))}
              </div>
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
                <PlusCircle size={18} />
                <span>{isSubmitting ? "Guardando..." : "Guardar Venta"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
