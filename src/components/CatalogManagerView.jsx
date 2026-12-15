import React, { useState, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Search,
  Tag,
  Layers,
  Clock,
} from "lucide-react";
import {
  formatCurrencyBs,
  normalizeSearchText,
  parseAmountBs,
} from "../utils/formatters.js";

const CATEGORIES = ["Todos", "Individual", "Combo", "Productividad"];

function InlineCatalogPrice({ item, onQuickPriceChange }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const start = () => {
    setDraft(String(item.precio_bs || 0));
    setEditing(true);
  };

  const commit = async () => {
    if (busy) return;
    const nextPrice = parseAmountBs(draft);
    if (nextPrice === Number(item.precio_bs)) {
      setEditing(false);
      return;
    }
    setBusy(true);
    try {
      await onQuickPriceChange(item.id, nextPrice);
      setEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <div className="inline-editor-wrap">
        <input
          type="text"
          inputMode="decimal"
          className="inline-input inline-input-price mono"
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              setEditing(false);
            }
          }}
        />
        <button
          type="button"
          className="inline-action-ok"
          onClick={commit}
          disabled={busy}
        >
          <Check size={13} />
        </button>
        <button
          type="button"
          className="inline-action-cancel"
          onClick={() => setEditing(false)}
          disabled={busy}
        >
          <X size={13} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`catalog-price-btn mono ${saved ? "saved-flash" : ""}`}
      onClick={start}
      onDoubleClick={start}
      title="Toca para editar el precio base al instante"
    >
      {saved ? (
        <span className="saved-pill">
          <Check size={13} /> Guardado
        </span>
      ) : (
        <>
          <span>{formatCurrencyBs(item.precio_bs)}</span>
          <Pencil size={12} className="inline-hint-icon" />
        </>
      )}
    </button>
  );
}

export default function CatalogManagerView({
  catalog = [],
  onSaveCatalog,
  isSaving,
}) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("Todos");
  const [modalItem, setModalItem] = useState(null); // null | { ... } (new or edit)

  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("Individual");
  const [precioBs, setPrecioBs] = useState("");
  const [referenciaUsd, setReferenciaUsd] = useState("");
  const [duracionDias, setDuracionDias] = useState("30");
  const [cuposMadre, setCuposMadre] = useState("5");
  const [activo, setActivo] = useState(true);

  const filteredCatalog = useMemo(() => {
    const q = normalizeSearchText(search);
    return catalog.filter((c) => {
      if (catFilter !== "Todos" && c.categoria !== catFilter) return false;
      if (!q) return true;
      return normalizeSearchText(
        `${c.nombre} ${c.categoria} ${c.referencia_usd}`
      ).includes(q);
    });
  }, [catalog, search, catFilter]);

  const openCreate = () => {
    setModalItem({ isNew: true });
    setNombre("");
    setCategoria("Individual");
    setPrecioBs("");
    setReferenciaUsd("");
    setDuracionDias("30");
    setCuposMadre("5");
    setActivo(true);
  };

  const openEdit = (item) => {
    setModalItem(item);
    setNombre(item.nombre || "");
    setCategoria(item.categoria || "Individual");
    setPrecioBs(String(item.precio_bs ?? 0));
    setReferenciaUsd(item.referencia_usd || "");
    setDuracionDias(String(item.duracion_dias || 30));
    setCuposMadre(String(item.cupos_cuenta_madre || 5));
    setActivo(item.activo !== false);
  };

  const handleQuickPriceChange = async (id, nextPriceBs) => {
    const updated = catalog.map((c) =>
      c.id === id ? { ...c, precio_bs: nextPriceBs } : c
    );
    await onSaveCatalog(updated);
  };

  const handleDelete = async (item) => {
    const updated = catalog.filter((c) => c.id !== item.id);
    await onSaveCatalog(updated);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    const record = {
      id: modalItem?.isNew ? `cat-${Date.now()}` : modalItem.id,
      nombre: nombre.trim(),
      categoria,
      precio_bs: parseAmountBs(precioBs),
      referencia_usd: referenciaUsd.trim(),
      duracion_dias: Math.max(1, Number.parseInt(duracionDias, 10) || 30),
      cupos_cuenta_madre: Math.max(1, Number.parseInt(cuposMadre, 10) || 5),
      activo,
    };

    const nextList = modalItem?.isNew
      ? [record, ...catalog]
      : catalog.map((c) => (c.id === record.id ? record : c));

    await onSaveCatalog(nextList);
    setModalItem(null);
  };

  return (
    <section className="catalog-section">
      <div className="section-head-bar">
        <div>
          <h2 className="section-title">Gestor de Precios y Servicios</h2>
          <p className="section-subtitle">
            Edita precios base, combos y cupos por cuenta madre sincronizados con
            Google Sheets
          </p>
        </div>

        <button
          type="button"
          className="btn-primary btn-compact"
          onClick={openCreate}
        >
          <Plus size={16} />
          <span>Nuevo Plan / Combo</span>
        </button>
      </div>

      <div className="filters-section">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Buscar servicio o combo en el catálogo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearch("")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="filter-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-tab ${catFilter === cat ? "active" : ""}`}
              onClick={() => setCatFilter(cat)}
            >
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="catalog-grid">
        {filteredCatalog.map((item) => (
          <article
            key={item.id}
            className={`catalog-card ${!item.activo ? "is-inactive" : ""}`}
          >
            <div className="catalog-card-top">
              <div>
                <div className="catalog-title-row">
                  <h3 className="catalog-name">{item.nombre}</h3>
                  <span className="cat-badge">{item.categoria}</span>
                </div>

                <div className="catalog-meta-row">
                  <span>
                    <Clock size={12} /> {item.duracion_dias}d
                  </span>
                  <span>
                    <Layers size={12} /> {item.cupos_cuenta_madre} cupos/correo
                  </span>
                  {item.referencia_usd && (
                    <span className="ref-chip">
                      <Tag size={11} /> {item.referencia_usd}
                    </span>
                  )}
                </div>
              </div>

              <div className="catalog-card-tools">
                <button
                  type="button"
                  className="mini-tool-btn mini-tool-edit"
                  onClick={() => openEdit(item)}
                  title="Editar servicio/plan completo"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  className="mini-tool-btn mini-tool-del"
                  onClick={() => handleDelete(item)}
                  title="Eliminar del catálogo"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="catalog-price-bar">
              <span className="catalog-price-label">Precio base (toca para editar):</span>
              <InlineCatalogPrice
                item={item}
                onQuickPriceChange={handleQuickPriceChange}
              />
            </div>
          </article>
        ))}
      </div>

      {modalItem && (
        <div
          className="modal-backdrop modal-backdrop-center"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSaving) setModalItem(null);
          }}
        >
          <div className="confirm-dialog mother-edit-dialog">
            <div className="modal-header" style={{ padding: "0 0 12px" }}>
              <h3 className="modal-title">
                {modalItem.isNew ? "Nuevo Plan o Combo" : `Editar: ${modalItem.nombre}`}
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModalItem(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="sale-form text-left">
              <div className="form-group">
                <label className="form-label">Nombre del servicio o combo *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej. Netflix + Disney+"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Categoría</label>
                  <select
                    className="form-input"
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                  >
                    <option value="Individual">Individual</option>
                    <option value="Combo">Combo</option>
                    <option value="Productividad">Productividad</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Precio base (Bs) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-input mono"
                    placeholder="4800"
                    value={precioBs}
                    onChange={(e) => setPrecioBs(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Referencia interna (USD / Cód.)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. $3.50"
                    value={referenciaUsd}
                    onChange={(e) => setReferenciaUsd(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Duración por defecto (días)</label>
                  <input
                    type="number"
                    min={1}
                    className="form-input mono"
                    value={duracionDias}
                    onChange={(e) => setDuracionDias(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Cupos por Cuenta Madre</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    className="form-input mono"
                    value={cuposMadre}
                    onChange={(e) => setCuposMadre(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Visible en ventas rápidas</label>
                  <button
                    type="button"
                    className={`duration-btn ${activo ? "active" : ""}`}
                    style={{ height: "44px" }}
                    onClick={() => setActivo((v) => !v)}
                  >
                    {activo ? "✓ Activo" : "Oculto"}
                  </button>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalItem(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isSaving}
                >
                  {isSaving ? "Sincronizando..." : "Guardar en Catálogo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
