import React, { useState, useMemo } from "react";
import {
  Mail,
  Copy,
  Check,
  Search,
  X,
  Plus,
  Minus,
  UserPlus,
  ExternalLink,
  Pencil,
  AlertTriangle,
  Layers,
  Building2,
  KeyRound,
} from "lucide-react";
import { normalizeSearchText } from "../utils/formatters.js";

export default function MotherAccountsView({
  motherAccounts = [],
  onUpdateMotherConfig,
  onEditClient,
  onAssignNewClient,
  onViewClientsInEmail,
}) {
  const [query, setQuery] = useState("");
  const [quotaFilter, setQuotaFilter] = useState("all"); // "all" | "free" | "full"
  const [copiedKey, setCopiedKey] = useState("");
  const [editingMother, setEditingMother] = useState(null);
  const [isAddingMother, setIsAddingMother] = useState(false);

  // Estado formulario para crear/editar configuración de Cuenta Madre
  const [formCorreo, setFormCorreo] = useState("");
  const [formServicio, setFormServicio] = useState("");
  const [formCupos, setFormCupos] = useState("5");
  const [formClave, setFormClave] = useState("");
  const [formProveedor, setFormProveedor] = useState("");
  const [formNotas, setFormNotas] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);

  const counts = useMemo(() => {
    let free = 0;
    let full = 0;
    for (const m of motherAccounts) {
      if (m.isFull) full++;
      else free++;
    }
    return { all: motherAccounts.length, free, full };
  }, [motherAccounts]);

  const filteredList = useMemo(() => {
    const q = normalizeSearchText(query);
    return motherAccounts.filter((m) => {
      if (quotaFilter === "free" && m.isFull) return false;
      if (quotaFilter === "full" && !m.isFull) return false;
      if (!q) return true;

      const clientNames = m.clientes.map((c) => c.cliente).join(" ");
      const haystack = normalizeSearchText(
        `${m.correo} ${m.servicios.join(" ")} ${m.proveedor} ${clientNames}`
      );
      return haystack.includes(q);
    });
  }, [motherAccounts, query, quotaFilter]);

  const handleCopy = async (correo) => {
    try {
      await navigator.clipboard.writeText(correo);
      setCopiedKey(correo);
      setTimeout(() => setCopiedKey(""), 1600);
    } catch {
      // ignore
    }
  };

  const handleQuickStepSlots = async (mother, delta) => {
    const nextMax = Math.max(1, Number(mother.cupos_max || 5) + delta);
    await onUpdateMotherConfig({
      correo: mother.correo,
      servicio: mother.servicio,
      cupos_max: nextMax,
      clave_maestra: mother.clave_maestra || "",
      proveedor: mother.proveedor || "",
      notas: mother.notas || "",
    });
  };

  const openMotherForm = (mother = null) => {
    if (mother) {
      setEditingMother(mother);
      setIsAddingMother(false);
      setFormCorreo(mother.correo);
      setFormServicio(mother.servicio || "");
      setFormCupos(String(mother.cupos_max || 5));
      setFormClave(mother.clave_maestra || "");
      setFormProveedor(mother.proveedor || "");
      setFormNotas(mother.notas || "");
    } else {
      setEditingMother(null);
      setIsAddingMother(true);
      setFormCorreo("");
      setFormServicio("Netflix");
      setFormCupos("5");
      setFormClave("");
      setFormProveedor("");
      setFormNotas("");
    }
  };

  const handleSaveMotherForm = async (e) => {
    e.preventDefault();
    if (!formCorreo.trim()) return;
    setSavingConfig(true);
    try {
      await onUpdateMotherConfig({
        correo: formCorreo.trim(),
        servicio: formServicio.trim(),
        cupos_max: Math.max(1, Number.parseInt(formCupos, 10) || 5),
        clave_maestra: formClave.trim(),
        proveedor: formProveedor.trim(),
        notas: formNotas.trim(),
      });
      setEditingMother(null);
      setIsAddingMother(false);
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <section className="mothers-section">
      <div className="section-head-bar">
        <div>
          <h2 className="section-title">Control de Cupos por Cuenta Madre</h2>
          <p className="section-subtitle">
             Monitorea perfiles ocupados vs. libres por correo electrónico para evitar sobreventas
          </p>
        </div>

        <button
          type="button"
          className="btn-primary btn-compact"
          onClick={() => openMotherForm(null)}
        >
          <Plus size={16} />
          <span>Nueva Cuenta Madre</span>
        </button>
      </div>

      <div className="filters-section">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Buscar correo madre, servicio o cliente asignado..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery("")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="filter-tabs">
          <button
            type="button"
            className={`filter-tab ${quotaFilter === "all" ? "active" : ""}`}
            onClick={() => setQuotaFilter("all")}
          >
            <span>Todas</span>
            <span className="tab-count">{counts.all}</span>
          </button>
          <button
            type="button"
            className={`filter-tab ${quotaFilter === "free" ? "active" : ""}`}
            onClick={() => setQuotaFilter("free")}
          >
            <span className="tab-dot dot-green" />
            <span>Con cupos libres</span>
            <span className="tab-count">{counts.free}</span>
          </button>
          <button
            type="button"
            className={`filter-tab ${quotaFilter === "full" ? "active" : ""}`}
            onClick={() => setQuotaFilter("full")}
          >
            <span className="tab-dot dot-red" />
            <span>Llenas / Sobrecupo</span>
            <span className="tab-count">{counts.full}</span>
          </button>
        </div>
      </div>

      {filteredList.length === 0 ? (
        <div className="state-card">
          <Layers size={32} className="state-icon" />
          <h3>No hay cuentas madre en esta vista</h3>
          <p>
            Al asignar un correo electrónico a tus clientes o pulsar "Nueva Cuenta
            Madre", verás aquí sus cupos ocupados y disponibles automáticamente.
          </p>
        </div>
      ) : (
        <div className="mothers-grid">
          {filteredList.map((m) => {
            const pct = Math.min(
              100,
              Math.round((m.ocupados / Math.max(1, m.cupos_max)) * 100)
            );

            return (
              <article
                key={m.key}
                className={`mother-card quota-border-${m.quotaStatus}`}
              >
                <div className="mother-card-top">
                  <div className="mother-email-block">
                    <div className="mother-email-row">
                      <Mail size={15} className="cyan-text" />
                      <h3 className="mother-email-title">{m.correo}</h3>
                      <button
                        type="button"
                        className="mini-icon-btn"
                        onClick={() => handleCopy(m.correo)}
                        title="Copiar correo"
                      >
                        {copiedKey === m.correo ? (
                          <Check size={13} className="text-ok" />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                    </div>

                    <div className="mother-tags-row">
                      <span className="service-pill">{m.servicio}</span>
                      {m.proveedor && (
                        <span className="provider-chip">
                          <Building2 size={11} /> {m.proveedor}
                        </span>
                      )}
                      {m.clave_maestra && (
                        <span className="pin-chip">
                          <KeyRound size={11} /> {m.clave_maestra}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="mini-tool-btn mini-tool-edit"
                    onClick={() => openMotherForm(m)}
                    title="Configurar cupos, clave maestra y proveedor"
                  >
                    <Pencil size={14} />
                  </button>
                </div>

                {/* Barra visual de ocupación */}
                <div className="quota-meter-box">
                  <div className="quota-meter-labels">
                    <span className={`quota-status-text q-text-${m.quotaStatus}`}>
                      {m.isOverCapacity ? (
                        <>
                          <AlertTriangle size={13} /> {m.ocupados}/{m.cupos_max}{" "}
                          perfiles ocupados (SOBRECUPO)
                        </>
                      ) : m.isFull ? (
                        <>
                          {m.ocupados}/{m.cupos_max} perfiles ocupados · LLENO
                        </>
                      ) : (
                        <>
                          {m.ocupados}/{m.cupos_max} perfiles ocupados ·{" "}
                          <strong>
                            {m.libres} {m.libres === 1 ? "cupo libre" : "cupos libres"}
                          </strong>
                        </>
                      )}
                    </span>

                    <div
                      className="slots-stepper"
                      title="Ajustar cupos máximos de este correo"
                    >
                      <span>Máx:</span>
                      <button
                        type="button"
                        onClick={() => handleQuickStepSlots(m, -1)}
                        disabled={m.cupos_max <= 1}
                      >
                        <Minus size={11} />
                      </button>
                      <strong className="mono">{m.cupos_max}</strong>
                      <button
                        type="button"
                        onClick={() => handleQuickStepSlots(m, 1)}
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  </div>

                  <div className="quota-progress-track">
                    <div
                      className={`quota-progress-fill fill-${m.quotaStatus}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Clientes ocupando esta cuenta madre */}
                <div className="mother-clients-list">
                  {m.clientes.length === 0 ? (
                    <div className="mother-no-clients">
                      Cuenta disponible · 0 clientes asignados todavía
                    </div>
                  ) : (
                    m.clientes.map((c) => (
                      <div key={c.id} className="mother-client-row">
                        <div className="mc-left">
                          <span className={`status-dot-inline dot-${c.status}`} />
                          <span className="mc-name">{c.cliente}</span>
                          {c.pin_perfil && (
                            <span className="mc-pin">{c.pin_perfil}</span>
                          )}
                        </div>
                        <div className="mc-right">
                          <span className={`mc-exp sub-${c.status} mono`}>
                            {c.fechaVencimientoDisplay}
                          </span>
                          <button
                            type="button"
                            className="mc-edit-btn"
                            onClick={() => onEditClient(c, "form")}
                            title="Editar o migrar cliente de correo"
                          >
                            <Pencil size={12} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="mother-card-actions">
                  <button
                    type="button"
                    className="btn-secondary btn-compact"
                    onClick={() => onViewClientsInEmail(m.correo)}
                  >
                    <ExternalLink size={14} />
                    <span>Filtrar ({m.ocupados})</span>
                  </button>

                  <button
                    type="button"
                    className={`btn-compact ${
                      m.isFull ? "btn-warn-outline" : "btn-primary"
                    }`}
                    onClick={() =>
                      onAssignNewClient({
                        correo_cuenta: m.correo,
                        servicio: m.servicio,
                        proveedor: m.proveedor,
                      })
                    }
                  >
                    <UserPlus size={14} />
                    <span>{m.isFull ? "Lleno (Asignar)" : "+ Asignar cupo"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal edición/registro de Cuenta Madre */}
      {(editingMother || isAddingMother) && (
        <div
          className="modal-backdrop modal-backdrop-center"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingConfig) {
              setEditingMother(null);
              setIsAddingMother(false);
            }
          }}
        >
          <div className="confirm-dialog mother-edit-dialog">
            <div className="modal-header" style={{ padding: "0 0 12px" }}>
              <h3 className="modal-title">
                {editingMother ? "Configurar Cuenta Madre" : "Nueva Cuenta Madre"}
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setEditingMother(null);
                  setIsAddingMother(false);
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMotherForm} className="sale-form text-left">
              <div className="form-group">
                <label className="form-label">Correo electrónico *</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="cuenta01@novastream.com"
                  value={formCorreo}
                  onChange={(e) => setFormCorreo(e.target.value)}
                  readOnly={Boolean(editingMother)}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Servicio principal</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. Netflix"
                    value={formServicio}
                    onChange={(e) => setFormServicio(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Cupos / Perfiles máx.</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    className="form-input mono"
                    value={formCupos}
                    onChange={(e) => setFormCupos(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Contraseña maestra</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Clave del correo/cuenta"
                    value={formClave}
                    onChange={(e) => setFormClave(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Proveedor</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. Propio / Mayorista"
                    value={formProveedor}
                    onChange={(e) => setFormProveedor(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Notas de la cuenta</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Fecha de corte del proveedor, facturación..."
                  value={formNotas}
                  onChange={(e) => setFormNotas(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEditingMother(null);
                    setIsAddingMother(false);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={savingConfig}
                >
                  {savingConfig ? "Guardando..." : "Guardar Cuenta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
