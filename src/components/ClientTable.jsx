import React from "react";
import {
  MessageCircle,
  RotateCw,
  Pencil,
  Trash2,
  History,
  Coins,
} from "lucide-react";
import {
  buildWhatsAppDebtUrl,
  buildWhatsAppReminderUrl,
  extractEmails,
} from "../utils/formatters.js";
import {
  InlineEmailEditor,
  InlinePaymentEditor,
  InlinePriceEditor,
} from "./InlineEditControls.jsx";

export default function ClientTable({
  items,
  motherAccounts = [],
  onEdit,
  onInlineSave,
  onRenew,
  onRequestDelete,
  onFilterByMother,
  busyCardId,
}) {
  return (
    <div className="table-card-wrapper">
      <div className="table-hint-bar">
        💡 Toca o haz doble clic sobre <strong>Correo</strong>,{" "}
        <strong>Precio</strong> o <strong>Estado de pago</strong> para editar y
        guardar al instante.
      </div>
      <div className="table-scroll">
        <table className="crm-table">
          <thead>
            <tr>
              <th>Cliente / WhatsApp</th>
              <th>Servicio</th>
              <th>Correo / Cuenta Madre</th>
              <th>Precio (Bs)</th>
              <th>Estado Pago</th>
              <th>Vencimiento</th>
              <th className="th-actions">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const isBusy = busyCardId === item.id;
              const hasDebt = Number(item.deuda_pendiente) > 0;
              const emails = extractEmails(
                item.correo_cuenta || item.cuenta_asignada
              );
              const mother =
                emails.length > 0
                  ? motherAccounts.find(
                      (m) => m.key === emails[0].toLowerCase()
                    )
                  : null;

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

              return (
                <tr
                  key={item.id}
                  className={`tr-status-${item.status} ${
                    hasDebt ? "tr-has-debt" : ""
                  }`}
                >
                  <td>
                    <div className="td-client-name">{item.cliente}</div>
                    <div className="td-sub mono">
                      {item.whatsapp ? `+${item.whatsapp}` : "Sin teléfono"}
                    </div>
                  </td>

                  <td>
                    <span className="service-pill">{item.servicio}</span>
                    {item.pin_perfil && (
                      <div className="td-sub">🔐 {item.pin_perfil}</div>
                    )}
                  </td>

                  <td className="td-email-cell">
                    <div className="td-email-flex">
                      <InlineEmailEditor
                        item={item}
                        motherAccounts={motherAccounts}
                        onInlineSave={onInlineSave}
                      />
                      {mother && (
                        <button
                          type="button"
                          className={`quota-pill quota-${mother.quotaStatus}`}
                          onClick={() => onFilterByMother(mother.correo)}
                          title="Filtrar por esta cuenta madre"
                        >
                          {mother.ocupados}/{mother.cupos_max}
                        </button>
                      )}
                    </div>
                  </td>

                  <td>
                    <InlinePriceEditor
                      item={item}
                      onInlineSave={onInlineSave}
                    />
                  </td>

                  <td>
                    <InlinePaymentEditor
                      item={item}
                      onInlineSave={onInlineSave}
                    />
                  </td>

                  <td>
                    <div className="td-venc-row">
                      <span className="mono font-bold">
                        {item.fechaVencimientoDisplay}
                      </span>
                      <span className={`status-dot-inline dot-${item.status}`} />
                    </div>
                    <div className={`td-sub sub-${item.status}`}>
                      {item.remainingText}
                    </div>
                  </td>

                  <td>
                    <div className="table-actions">
                      {hasDebt && (
                        <a
                          href={item.whatsapp ? debtUrl : undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`tbl-btn tbl-btn-debt ${
                            !item.whatsapp ? "is-disabled" : ""
                          }`}
                          title="Cobrar deuda por WhatsApp"
                        >
                          <Coins size={14} />
                        </a>
                      )}

                      <a
                        href={item.whatsapp ? reminderUrl : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`tbl-btn tbl-btn-wa ${
                          !item.whatsapp ? "is-disabled" : ""
                        }`}
                        title="Recordar vencimiento por WhatsApp"
                      >
                        <MessageCircle size={14} />
                      </a>

                      <button
                        type="button"
                        className="tbl-btn tbl-btn-renew"
                        onClick={() => onRenew(item, 30)}
                        disabled={isBusy}
                        title="Renovar +30 días (limpia deuda y registra ingreso)"
                      >
                        <RotateCw size={13} className={isBusy ? "spin" : ""} />
                        <span>+30d</span>
                      </button>

                      <button
                        type="button"
                        className="tbl-btn tbl-btn-renew90"
                        onClick={() => onRenew(item, 90)}
                        disabled={isBusy}
                        title="Renovar +3 meses (+90 días)"
                      >
                        <span>+3m</span>
                      </button>

                      <button
                        type="button"
                        className="tbl-btn"
                        onClick={() => onEdit(item, "history")}
                        title="Ver bitácora"
                      >
                        <History size={14} />
                      </button>

                      <button
                        type="button"
                        className="tbl-btn tbl-btn-edit"
                        onClick={() => onEdit(item, "form")}
                        title="Editar registro completo"
                      >
                        <Pencil size={14} />
                      </button>

                      <button
                        type="button"
                        className="tbl-btn tbl-btn-del"
                        onClick={() => onRequestDelete(item)}
                        disabled={isBusy}
                        title="Eliminar"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
