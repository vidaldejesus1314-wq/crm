import React, { useState } from "react";
import { X, Copy, Check, Code2, CheckCircle2 } from "lucide-react";
import { APPS_SCRIPT_V2_CODE } from "../utils/appsScriptCode.js";

export default function AppsScriptUpgradeModal({
  isOpen,
  onClose,
  backendVersion,
}) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_V2_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="modal-backdrop modal-backdrop-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-sheet script-modal-sheet"
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div className="script-title-row">
            <Code2 size={20} className="cyan-text" />
            <div>
              <h2 className="modal-title">Google Apps Script v2.0</h2>
              <p className="modal-subtitle">
                {backendVersion >= 2
                  ? "✓ Tu hoja de Google Sheets ya está conectada con la versión 2.0"
                  : "Auto-crea las columnas de Deuda, Bitácora, Catálogo y Cuentas Madre"}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {backendVersion >= 2 && (
            <div className="script-connected-ok">
              <CheckCircle2 size={16} />
              <span>
                Backend v2 activo y sincronizando todas las funciones nuevas en la
                nube.
              </span>
            </div>
          )}

          <ol className="script-steps">
            <li>
              Haz clic en <strong>Copiar Código.gs v2</strong> abajo.
            </li>
            <li>
              En tu Google Sheet <strong>"Renovaciones"</strong>, abre{" "}
              <strong>Extensiones → Apps Script</strong>, reemplaza el código y
              presiona <strong>Ctrl + S</strong>.
            </li>
            <li>
              Ve a <strong>Implementar → Gestionar implementaciones → ✏️ Editar</strong>{" "}
              → elige <strong>Nueva versión</strong> → <strong>Implementar</strong>{" "}
              (conserva tu mismo enlace actual y no borra ningún cliente).
            </li>
          </ol>

          <div className="script-code-header">
            <span>Código.gs (v2.0 Auto-migrable)</span>
            <button
              type="button"
              className="btn-primary btn-compact"
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check size={15} /> ¡Copiado al portapapeles!
                </>
              ) : (
                <>
                  <Copy size={15} /> Copiar Código.gs v2
                </>
              )}
            </button>
          </div>

          <pre className="script-code-preview mono">
            <code>{APPS_SCRIPT_V2_CODE}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
