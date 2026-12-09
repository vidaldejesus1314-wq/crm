import React, { useState } from "react";
import {
  Calendar,
  Copy,
  Check,
  MessageCircle,
  RotateCw,
  Trash2,
  KeyRound,
  Phone,
} from "lucide-react";
import {
  buildWhatsAppReminderUrl,
  formatCurrencyBs,
  formatDateDisplay,
} from "../utils/formatters";

export default function ClientCard({
  item,
  onRenew,
  onRequestDelete,
  isBusy,
}) {
  const [copied, setCopied] = useState(false);

  const reminderUrl = buildWhatsAppReminderUrl({
    cliente: item.cliente,
    whatsapp: item.whatsapp,
    servicio: item.servicio,
    fechaVencimientoDisplay: item.fechaVencimientoDisplay,
  });

  const handleCopyAccount = async () => {
    if (!item.cuenta_asignada) return;
    try {
      await navigator.clipboard.writeText(item.cuenta_asignada);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <article className={`client-card status-${item.status}`}>
      <div className="card-header">
        <div className="card-identity">
          <h2 className="client-name">{item.cliente || "Sin nombre"}</h2>
          <div className="service-row">
            <span className="service-pill">{item.servicio || "Servicio"}</span>
            {item.precio_bs > 0 && (
              <span className="price-tag">{formatCurrencyBs(item.precio_bs)}</span>
            )}
          </div>
        </div>

        <div className={`status-badge badge-${item.status}`}>
          <span className="status-indicator" />
          <span>{item.statusLabel}</span>
        </div>
      </div>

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

      {item.cuenta_asignada && (
        <div className="account-bar">
          <div className="account-info">
            <KeyRound size={14} className="account-icon" />
            <span className="account-text" title={item.cuenta_asignada}>
              {item.cuenta_asignada}
            </span>
          </div>
          <button
            type="button"
            className="copy-chip"
            onClick={handleCopyAccount}
            title="Copiar cuenta/perfil asignado"
          >
            {copied ? (
              <>
                <Check size={13} /> Copiado
              </>
            ) : (
              <>
                <Copy size={13} /> Copiar
              </>
            )}
          </button>
        </div>
      )}

      <div className="card-actions">
        <a
          href={item.whatsapp ? reminderUrl : undefined}
          target="_blank"
          rel="noopener noreferrer"
          className={`btn-action btn-whatsapp ${!item.whatsapp ? "is-disabled" : ""}`}
          onClick={(e) => {
            if (!item.whatsapp) e.preventDefault();
          }}
        >
          <MessageCircle size={16} />
          <span>Recordar</span>
        </a>

        <button
          type="button"
          className="btn-action btn-renew"
          onClick={() => onRenew(item)}
          disabled={isBusy}
        >
          <RotateCw size={16} className={isBusy ? "spin" : ""} />
          <span>{isBusy ? "Procesando..." : "Renovar +30d"}</span>
        </button>

        <button
          type="button"
          className="btn-action btn-delete"
          onClick={() => onRequestDelete(item)}
          disabled={isBusy}
          aria-label={`Eliminar suscripción de ${item.cliente}`}
          title="Eliminar"
        >
          <Trash2 size={16} />
          <span className="delete-label">Eliminar</span>
        </button>
      </div>
    </article>
  );
}
