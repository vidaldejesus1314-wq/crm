import React from "react";
import { AlertTriangle } from "lucide-react";

export default function ConfirmDeleteModal({
  item,
  onCancel,
  onConfirm,
  isDeleting,
}) {
  if (!item) return null;

  return (
    <div
      className="modal-backdrop modal-backdrop-center"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onCancel();
      }}
    >
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
      >
        <div className="confirm-icon">
          <AlertTriangle size={24} />
        </div>
        <h3 id="confirm-delete-title" className="confirm-title">
          ¿Eliminar suscripción?
        </h3>
        <p className="confirm-text">
          Se eliminará el registro de <strong>{item.cliente}</strong> (
          {item.servicio}) de tu base de datos en Google Sheets.
        </p>

        <div className="confirm-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => onConfirm(item)}
            disabled={isDeleting}
          >
            {isDeleting ? "Eliminando..." : "Sí, eliminar"}
          </button>
        </div>
      </div>
    </div>
  );
}
