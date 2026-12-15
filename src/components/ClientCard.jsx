import React, { useState, useMemo } from "react";
import {
  Calendar,
  Copy,
  Check,
  MessageCircle,
  RotateCw,
  Trash2,
  KeyRound,
  Phone,
  Pencil,
  History,
  Coins,
  StickyNote,
  Building2,
} from "lucide-react";
import {
  buildWhatsAppDebtUrl,
  buildWhatsAppReminderUrl,
  extractEmails,
  formatCurrencyBs,
  formatDateDisplay,
} from "../utils/formatters.js";
import {
  InlineEmailEditor,
  InlinePaymentEditor,
  InlinePriceEditor,
} from "./InlineEditControls.jsx";

export default function ClientCard({
  item,
  motherAccounts = [],
  onEdit,
  onInlineSave,
  onRenew,
  onRequestDelete,
  onFilterByMother,
  isBusy,
}) {
  const [copied, setCopied] = useState(false);

  const reminderUrl = buildWhatsAppReminderUrl({
    cliente: item.cliente,
    whatsapp: item.whatsapp,
    servicio: item.servicio,
    fechaVencimientoDisplay: item.fechaVencimientoDisplay,
  });

  const debtUrl = buildWhatsAppDebtUrl({
    cliente: item.cliente,
    whatsapp: item.whatsapp,
    servicio: item.servicio,
    precio_bs: item.precio_bs,
    monto_abonado: item.monto_abonado,
    deuda_pendiente: item.deuda_pendiente,
  });

  const primaryMother = useMemo(() => {
    const emails = extractEmails(item.correo_cuenta || item.cuenta_asignada);
    if (emails.length === 0) return null;
    return (
      motherAccounts.find((m) => m.key === emails[0].toLowerCase()) || null
    );
  }, [item.correo_cuenta, item.cuenta_asignada, motherAccounts]);

  const handleCopyCredentials = async () => {
    const textToCopy = [item.correo_cuenta, item.pin_perfil]
      .filter(Boolean)
      .join(" | ");
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const hasDebt = Number(item.deuda_pendiente) > 0;
  const historyCount = Array.isArray(item.historial) ? item.historial.length : 0;

  return (
    <article
      className={`client-card status-${item.status} ${
        hasDebt ? "card-has-debt" : ""
      }`}
    >
      <div className="card-header">
        <div className="card-identity">
          <div className="client-name-row">
            <h2 className="client-name">{item.cliente || "Sin nombre"}</h2>
            {item.referencia && (
              <span className="ref-chip" title="Referencia interna">
                {item.referencia}
              </span>
            )}
          </div>

          <div className="service-row">
            <span className="service-pill">{item.servicio || "Servicio"}</span>
            <InlinePriceEditor item={item} onInlineSave={onInlineSave} />
            <InlinePaymentEditor item={item} onInlineSave={onInlineSave} />
          </div>
        </div>

        <div className="card-top-right">
          <div className={`status-badge badge-${item.status}`}>
            <span className="status-indicator" />
            <span>{item.statusLabel}</span>
          </div>

          <div className="card-quick-tools">
            <button
              type="button"
              className="mini-tool-btn"
              onClick={() => onEdit(item, "history")}
              title="Bitácora de pagos y cambios"
              aria-label="Ver bitácora"
            >
              <History size={14} />
              {historyCount > 0 && (
                <span className="mini-badge">{historyCount}</span>
              )}
            </button>

            <button
              type="button"
              className="mini-tool-btn mini-tool-edit"
              onClick={() => onEdit(item, "form")}
              title="Editar registro completo"
              aria-label="Editar registro"
            >
              <Pencil size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Destacado visual si el cliente tiene deuda o saldo pendiente */}
      {hasDebt && (
        <div className="debt-banner">
          <div className="debt-banner-info">
            <Coins size={15} className="debt-icon" />
            <div>
              <span className="debt-amount">
                Saldo pendiente: {formatCurrencyBs(item.deuda_pendiente)}
              </span>
              <span className="debt-sub">
                {" "}
                · Abonado: {formatCurrencyBs(item.monto_abonado)} de{" "}
                {formatCurrencyBs(item.precio_bs)}
              </span>
            </div>
          </div>

          <a
            href={item.whatsapp ? debtUrl : undefined}
            target="_blank"
            rel="noopener noreferrer"
            className={`btn-collect-debt ${!item.whatsapp ? "is-disabled" : ""}`}
            onClick={(e) => {
              if (!item.whatsapp) e.preventDefault();
            }}
          >
            <MessageCircle size={14} />
            <span>Cobrar Deuda</span>
          </a>
        </div>
      )}

      <div className="card-meta-grid">
        <div className="meta-box">
          <span className="meta-label">
            <Calendar size={13} /> Vencimiento
          </span>
          <span className="meta-value">{item.fechaVencimientoDisplay}</span>
          <span className={`meta-sub sub-${item.status}`}>
            {item.remainingText}
          </span>
        </div>

        <div className="meta-box">
          <span className="meta-label">
            <Phone size={13} /> WhatsApp
          </span>
          <span className="meta-value mono">
            {item.whatsapp ? `+${item.whatsapp}` : "No registrado"}
          </span>
          <span className="meta-sub">
            Inicio: {formatDateDisplay(item.fecha_inicio)} · {item.dias_duracion}d
          </span>
        </div>
      </div>

      {/* Barra de Cuenta Madre (editable en línea) + PIN + Cupos */}
      <div className="account-bar">
        <div className="account-info-col">
          <div className="account-info">
            <KeyRound size={14} className="account-icon" />
            <InlineEmailEditor
              item={item}
              motherAccounts={motherAccounts}
              onInlineSave={onInlineSave}
            />
          </div>

          {(item.pin_perfil || item.proveedor) && (
            <div className="account-extra-row">
              {item.pin_perfil && (
                <span className="pin-chip">🔐 {item.pin_perfil}</span>
              )}
              {item.proveedor && (
                <span className="provider-chip">
                  <Building2 size={11} /> {item.proveedor}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="account-bar-right">
          {primaryMother && (
            <button
              type="button"
              className={`quota-pill quota-${primaryMother.quotaStatus}`}
              onClick={() => onFilterByMother(primaryMother.correo)}
              title="Ver todos los clientes en esta cuenta madre"
            >
              {primaryMother.ocupados}/{primaryMother.cupos_max}
            </button>
          )}

          {(item.correo_cuenta || item.pin_perfil) && (
            <button
              type="button"
              className="copy-chip"
              onClick={handleCopyCredentials}
              title="Copiar correo y PIN"
            >
              {copied ? (
                <>
                  <Check size={13} /> Copiado
                </>
              ) : (
                <>
                  <Copy size={13} />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {item.notas && (
        <div className="notes-strip">
          <StickyNote size={13} />
          <span>{item.notas}</span>
        </div>
      )}

      {/* Acciones rápidas en 1 toque */}
      <div className="card-actions-v2">
        <a
          href={item.whatsapp ? reminderUrl : undefined}
          target="_blank"
          rel="noopener noreferrer"
          className={`btn-action btn-whatsapp ${
            !item.whatsapp ? "is-disabled" : ""
          }`}
          onClick={(e) => {
            if (!item.whatsapp) e.preventDefault();
          }}
          title="Enviar recordatorio de vencimiento por WhatsApp"
        >
          <MessageCircle size={15} />
          <span>Recordar</span>
        </a>

        <button
          type="button"
          className="btn-action btn-renew"
          onClick={() => onRenew(item, 30)}
          disabled={isBusy}
          title="Sumar +30 días, limpiar deuda a 0 Bs y registrar ingreso de hoy"
        >
          <RotateCw size={15} className={isBusy ? "spin" : ""} />
          <span>{isBusy ? "..." : "+30 días"}</span>
        </button>

        <button
          type="button"
          className="btn-action btn-renew-90"
          onClick={() => onRenew(item, 90)}
          disabled={isBusy}
          title="Renovación rápida +3 meses (+90 días)"
        >
          <span>+3 meses</span>
        </button>

        <button
          type="button"
          className="btn-action btn-delete"
          onClick={() => onRequestDelete(item)}
          disabled={isBusy}
          aria-label={`Eliminar suscripción de ${item.cliente}`}
          title="Eliminar"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </article>
  );
}
