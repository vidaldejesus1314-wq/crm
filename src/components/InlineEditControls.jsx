import React, { useState, useEffect, useRef } from "react";
import { Check, X, Pencil, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  checkMotherAccountQuotaAlert,
  formatCurrencyBs,
  parseAmountBs,
} from "../utils/formatters.js";

/**
 * Edición rápida en línea del Precio (Bs)
 * Permite doble clic o toque directo para modificar y guardar al instante.
 */
export function InlinePriceEditor({ item, onInlineSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const startEditing = (e) => {
    e.stopPropagation();
    setDraft(String(item.precio_bs || 0));
    setEditing(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const newPrice = parseAmountBs(draft);
    if (newPrice === Number(item.precio_bs)) {
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      // Si estaba pagado completo, actualizar monto_abonado al nuevo precio; si tenía deuda, recalcular deuda
      const wasPaidFull = Number(item.deuda_pendiente) <= 0;
      const nextAbonado = wasPaidFull
        ? newPrice
        : Math.min(newPrice, Number(item.monto_abonado) || 0);
      const nextDeuda = Math.max(
        0,
        Math.round((newPrice - nextAbonado) * 100) / 100
      );

      await onInlineSave(item, {
        precio_bs: newPrice,
        monto_abonado: nextAbonado,
        deuda_pendiente: nextDeuda,
      });

      setEditing(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <span
        className="inline-editor-wrap"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          className="inline-input inline-input-price mono"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSave();
            } else if (e.key === "Escape") {
              setEditing(false);
            }
          }}
          disabled={saving}
        />
        <button
          type="button"
          className="inline-action-ok"
          onClick={handleSave}
          disabled={saving}
          title="Guardar precio"
        >
          <Check size={13} />
        </button>
        <button
          type="button"
          className="inline-action-cancel"
          onClick={() => setEditing(false)}
          disabled={saving}
          title="Cancelar"
        >
          <X size={13} />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      className={`inline-trigger price-tag ${justSaved ? "saved-flash" : ""}`}
      onClick={startEditing}
      onDoubleClick={startEditing}
      title="Toca o haz doble clic para editar el precio en línea"
    >
      {justSaved ? (
        <span className="saved-pill">
          <Check size={12} /> Guardado
        </span>
      ) : (
        <>
          <span>{formatCurrencyBs(item.precio_bs)}</span>
          <Pencil size={10} className="inline-hint-icon" />
        </>
      )}
    </button>
  );
}

/**
 * Edición rápida en línea del Correo de Cuenta Madre (con alerta anti-sobreventa)
 */
export function InlineEmailEditor({
  item,
  motherAccounts = [],
  onInlineSave,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const startEditing = (e) => {
    e.stopPropagation();
    setDraft(item.correo_cuenta || "");
    setEditing(true);
  };

  const quotaAlert = editing
    ? checkMotherAccountQuotaAlert(
        draft,
        motherAccounts,
        item.id,
        item.servicio
      )
    : null;

  const handleSave = async () => {
    if (saving) return;
    const clean = draft.trim();
    if (clean === String(item.correo_cuenta || "").trim()) {
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      await onInlineSave(item, { correo_cuenta: clean });
      setEditing(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const listId = `mothers-dl-${item.id}`;

  if (editing) {
    return (
      <div
        className="inline-email-box"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inline-editor-wrap">
          <input
            ref={inputRef}
            type="email"
            list={listId}
            className="inline-input inline-input-email"
            placeholder="correo@cuentamadre.com"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSave();
              } else if (e.key === "Escape") {
                setEditing(false);
              }
            }}
            disabled={saving}
          />
          <datalist id={listId}>
            {motherAccounts.map((m) => (
              <option
                key={m.key}
                value={m.correo}
              >{`${m.servicio} (${m.ocupados}/${m.cupos_max})`}</option>
            ))}
          </datalist>
          <button
            type="button"
            className="inline-action-ok"
            onClick={handleSave}
            disabled={saving}
            title="Guardar correo"
          >
            <Check size={13} />
          </button>
          <button
            type="button"
            className="inline-action-cancel"
            onClick={() => setEditing(false)}
            disabled={saving}
            title="Cancelar"
          >
            <X size={13} />
          </button>
        </div>

        {quotaAlert && (
          <div className={`inline-quota-warn is-${quotaAlert.severity}`}>
            <AlertTriangle size={12} />
            <span>{quotaAlert.message}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`inline-email-trigger ${justSaved ? "saved-flash" : ""}`}
      onClick={startEditing}
      onDoubleClick={startEditing}
      title="Toca o haz doble clic para cambiar el correo de la cuenta"
    >
      {justSaved ? (
        <span className="saved-pill">
          <Check size={12} /> Guardado
        </span>
      ) : (
        <>
          <span className="account-text">
            {item.correo_cuenta || "Asignar correo..."}
          </span>
          <Pencil size={11} className="inline-hint-icon" />
        </>
      )}
    </button>
  );
}

/**
 * Edición rápida en línea del Estado de Pago / Abono / Deuda
 */
export function InlinePaymentEditor({ item, onInlineSave }) {
  const [open, setOpen] = useState(false);
  const [abonadoDraft, setAbonadoDraft] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const popRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onOut = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOut);
    return () => document.removeEventListener("mousedown", onOut);
  }, [open]);

  const handleOpen = (e) => {
    e.stopPropagation();
    setAbonadoDraft(String(item.monto_abonado ?? item.precio_bs ?? 0));
    setOpen(true);
  };

  const applyPayment = async (nextAbonado) => {
    if (saving) return;
    setSaving(true);
    try {
      const total = Number(item.precio_bs) || 0;
      const abonado = Math.max(0, parseAmountBs(nextAbonado));
      const deuda = Math.max(0, Math.round((total - abonado) * 100) / 100);

      await onInlineSave(item, {
        monto_abonado: abonado,
        deuda_pendiente: deuda,
      });

      setOpen(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const hasDebt = Number(item.deuda_pendiente) > 0;
  const previewAbono = parseAmountBs(abonadoDraft);
  const previewDeuda = Math.max(
    0,
    Math.round(((Number(item.precio_bs) || 0) - previewAbono) * 100) / 100
  );

  return (
    <div className="inline-payment-wrap" ref={popRef}>
      <button
        type="button"
        className={`payment-badge pay-${item.estado_pago} ${
          justSaved ? "saved-flash" : ""
        }`}
        onClick={handleOpen}
        onDoubleClick={handleOpen}
        title="Toca para registrar abono o cambiar estado de pago"
      >
        {justSaved ? (
          <span className="saved-pill">
            <Check size={12} /> Guardado
          </span>
        ) : hasDebt ? (
          <>
            <span>Debe {formatCurrencyBs(item.deuda_pendiente)}</span>
            <Pencil size={10} className="inline-hint-icon" />
          </>
        ) : (
          <>
            <CheckCircle2 size={12} />
            <span>Pagado</span>
            <Pencil size={10} className="inline-hint-icon" />
          </>
        )}
      </button>

      {open && (
        <div
          className="inline-payment-popover"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pop-title">
            Estado de pago · Total {formatCurrencyBs(item.precio_bs)}
          </div>

          <div className="pop-quick-btns">
            <button
              type="button"
              className="pop-btn-paid"
              disabled={saving}
              onClick={() => applyPayment(item.precio_bs)}
            >
              <Check size={13} /> Pagado 100% (0 Bs deuda)
            </button>
            <button
              type="button"
              className="pop-btn-unpaid"
              disabled={saving}
              onClick={() => applyPayment(0)}
            >
              Debe todo
            </button>
          </div>

          <label className="pop-label">Monto abonado (Bs):</label>
          <div className="pop-input-row">
            <input
              type="text"
              inputMode="decimal"
              className="inline-input mono"
              value={abonadoDraft}
              onChange={(e) => setAbonadoDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyPayment(abonadoDraft);
                } else if (e.key === "Escape") {
                  setOpen(false);
                }
              }}
            />
            <button
              type="button"
              className="pop-save-btn"
              disabled={saving}
              onClick={() => applyPayment(abonadoDraft)}
            >
              Guardar
            </button>
          </div>
          <div className="pop-preview">
            Saldo pendiente resultante:{" "}
            <strong className={previewDeuda > 0 ? "text-debt" : "text-ok"}>
              {formatCurrencyBs(previewDeuda)}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}
