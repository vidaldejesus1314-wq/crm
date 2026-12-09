import React, { useEffect, useState, useCallback } from "react";
import { Delete, Lock, ShieldCheck } from "lucide-react";
import { ADMIN_PIN } from "../config";

export default function PinLockScreen({ onUnlock }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [success, setSuccess] = useState(false);

  const verifyPin = useCallback(
    (candidate) => {
      if (candidate === String(ADMIN_PIN)) {
        setSuccess(true);
        setError(false);
        sessionStorage.setItem("novastream_auth", "true");
        setTimeout(() => {
          onUnlock();
        }, 180);
      } else {
        setError(true);
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate(120);
        }
        setTimeout(() => {
          setPin("");
          setError(false);
        }, 480);
      }
    },
    [onUnlock]
  );

  const handleDigit = useCallback(
    (digit) => {
      if (error || success || pin.length >= 4) return;
      const next = pin + digit;
      setPin(next);
      if (next.length === 4) {
        verifyPin(next);
      }
    },
    [pin, error, success, verifyPin]
  );

  const handleBackspace = useCallback(() => {
    if (error || success) return;
    setPin((prev) => prev.slice(0, -1));
  }, [error, success]);

  const handleClear = useCallback(() => {
    if (error || success) return;
    setPin("");
  }, [error, success]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDigit, handleBackspace, handleClear]);

  const keypadDigits = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="pin-screen">
      <div className="pin-glow" aria-hidden="true" />

      <div className="pin-container">
        <div className="pin-brand">
          <div className={`pin-icon-ring ${success ? "is-success" : ""} ${error ? "is-error" : ""}`}>
            {success ? <ShieldCheck size={28} /> : <Lock size={26} />}
          </div>
          <div className="pin-brand-tag">PANEL PRIVADO</div>
          <h1 className="pin-title">
            NOVASTREAM <span>Control</span>
          </h1>
          <p className="pin-subtitle">
            {error ? "PIN incorrecto, intenta de nuevo" : "Ingresa tu PIN de 4 dígitos"}
          </p>
        </div>

        <div
          className={`pin-dots ${error ? "shake" : ""}`}
          role="status"
          aria-label={`PIN ingresado: ${pin.length} de 4 dígitos`}
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`pin-dot ${filled ? "filled" : ""} ${error ? "error" : ""} ${
                  success ? "success" : ""
                }`}
              />
            );
          })}
        </div>

        <div className="pin-keypad" role="group" aria-label="Teclado numérico">
          {keypadDigits.map((digit) => (
            <button
              key={digit}
              type="button"
              className="pin-key"
              onClick={() => handleDigit(digit)}
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            className="pin-key pin-key-aux"
            onClick={handleClear}
            disabled={!pin.length}
            aria-label="Limpiar PIN"
          >
            C
          </button>

          <button
            type="button"
            className="pin-key"
            onClick={() => handleDigit("0")}
          >
            0
          </button>

          <button
            type="button"
            className="pin-key pin-key-aux"
            onClick={handleBackspace}
            disabled={!pin.length}
            aria-label="Borrar último dígito"
          >
            <Delete size={22} />
          </button>
        </div>
      </div>
    </div>
  );
}
