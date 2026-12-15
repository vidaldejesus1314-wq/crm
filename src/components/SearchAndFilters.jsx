import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Search,
  X,
  Mail,
  ChevronDown,
  LayoutGrid,
  Table2,
  AlertTriangle,
  UserPlus,
  Coins,
} from "lucide-react";
import { normalizeSearchText } from "../utils/formatters.js";

const STATUS_FILTERS = [
  { id: "all", label: "Todos", countKey: "all" },
  { id: "recent", label: "Recientes", countKey: "recent", dot: "cyan" },
  { id: "expiring", label: "Por Vencer", countKey: "expiring", dot: "yellow" },
  { id: "expired", label: "Vencidos", countKey: "expired", dot: "red" },
  { id: "active", label: "Activos", countKey: "active", dot: "green" },
];

export default function SearchAndFilters({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onlyWithDebt,
  onToggleDebt,
  selectedMotherEmail,
  onSelectMotherEmail,
  motherAccounts,
  counts,
  viewMode,
  onViewModeChange,
  onAssignToMother,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [emailSearch, setEmailSearch] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredMothers = useMemo(() => {
    const q = normalizeSearchText(emailSearch);
    if (!q) return motherAccounts;
    return motherAccounts.filter((m) =>
      normalizeSearchText(`${m.correo} ${m.servicio} ${m.proveedor}`).includes(q)
    );
  }, [motherAccounts, emailSearch]);

  const activeMother = useMemo(() => {
    if (!selectedMotherEmail) return null;
    return (
      motherAccounts.find(
        (m) => m.key === selectedMotherEmail.toLowerCase()
      ) || null
    );
  }, [motherAccounts, selectedMotherEmail]);

  const hasAnyFilter =
    statusFilter !== "all" ||
    onlyWithDebt ||
    Boolean(selectedMotherEmail) ||
    Boolean(searchQuery);

  return (
    <section className="filters-section" aria-label="Búsqueda y filtros combinables">
      {/* Buscador instantáneo multicriterio */}
      <div className="search-row">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Buscar cliente, teléfono, correo madre o servicio..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            autoComplete="off"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange("")}
              aria-label="Limpiar búsqueda"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="view-switcher" role="group" aria-label="Modo de vista">
          <button
            type="button"
            className={`view-btn ${viewMode === "cards" ? "active" : ""}`}
            onClick={() => onViewModeChange("cards")}
            title="Vista de tarjetas"
            aria-label="Vista de tarjetas"
          >
            <LayoutGrid size={17} />
          </button>
          <button
            type="button"
            className={`view-btn ${viewMode === "table" ? "active" : ""}`}
            onClick={() => onViewModeChange("table")}
            title="Vista de tabla editable"
            aria-label="Vista de tabla editable"
          >
            <Table2 size={17} />
          </button>
        </div>
      </div>

      {/* Barra de filtros rápidos combinables */}
      <div className="filter-tabs" role="tablist" aria-label="Filtros dinámicos">
        {STATUS_FILTERS.map((tab) => {
          const isActive =
            tab.id === "all"
              ? statusFilter === "all" && !onlyWithDebt && !selectedMotherEmail
              : statusFilter === tab.id;
          const count = counts[tab.countKey] ?? 0;

          return (
            <button
              key={tab.id}
              type="button"
              className={`filter-tab ${isActive ? "active" : ""}`}
              onClick={() => {
                if (tab.id === "all") {
                  onStatusFilterChange("all");
                  if (onlyWithDebt) onToggleDebt(false);
                  if (selectedMotherEmail) onSelectMotherEmail("");
                } else {
                  onStatusFilterChange(
                    statusFilter === tab.id ? "all" : tab.id
                  );
                }
              }}
            >
              {tab.dot && <span className={`tab-dot dot-${tab.dot}`} />}
              <span>{tab.label}</span>
              <span className="tab-count">{count}</span>
            </button>
          );
        })}

        {/* Filtro combinable: Con Deuda / Saldo Pendiente */}
        <button
          type="button"
          className={`filter-tab filter-tab-debt ${
            onlyWithDebt ? "active-debt" : ""
          } ${counts.withDebt > 0 ? "has-debt-items" : ""}`}
          onClick={() => onToggleDebt(!onlyWithDebt)}
        >
          <Coins size={13} />
          <span>Con Deuda</span>
          <span className="tab-count">{counts.withDebt ?? 0}</span>
        </button>
      </div>

      {/* Filtro desplegable con buscador por Correo / Cuenta Madre */}
      <div className="secondary-filters-row">
        <div className="mother-dropdown-wrap" ref={dropdownRef}>
          <button
            type="button"
            className={`mother-select-btn ${
              selectedMotherEmail ? "has-selection" : ""
            }`}
            onClick={() => setDropdownOpen((o) => !o)}
          >
            <Mail size={15} className="cyan-text" />
            <span className="mother-select-label">
              {activeMother
                ? `${activeMother.correo} (${activeMother.ocupados}/${activeMother.cupos_max})`
                : selectedMotherEmail
                ? selectedMotherEmail
                : "Filtrar por Correo / Cuenta Madre"}
            </span>
            <ChevronDown
              size={15}
              className={`chevron-icon ${dropdownOpen ? "open" : ""}`}
            />
          </button>

          {selectedMotherEmail && (
            <button
              type="button"
              className="clear-mother-btn"
              onClick={() => onSelectMotherEmail("")}
              title="Quitar filtro de correo"
            >
              <X size={14} />
            </button>
          )}

          {dropdownOpen && (
            <div className="mother-dropdown-panel">
              <div className="mother-dropdown-search">
                <Search size={14} className="text-muted" />
                <input
                  type="text"
                  placeholder="Buscar correo de Netflix, Disney+, Spotify..."
                  value={emailSearch}
                  onChange={(e) => setEmailSearch(e.target.value)}
                  autoFocus
                />
                {emailSearch && (
                  <button
                    type="button"
                    onClick={() => setEmailSearch("")}
                    className="mini-clear"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="mother-dropdown-list">
                <button
                  type="button"
                  className={`mother-option ${
                    !selectedMotherEmail ? "selected" : ""
                  }`}
                  onClick={() => {
                    onSelectMotherEmail("");
                    setDropdownOpen(false);
                  }}
                >
                  <span>Todas las cuentas madre</span>
                  <span className="quota-pill quota-neutral">
                    {motherAccounts.length} correos
                  </span>
                </button>

                {filteredMothers.length === 0 ? (
                  <div className="mother-empty">
                    No se encontraron correos con "{emailSearch}"
                  </div>
                ) : (
                  filteredMothers.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      className={`mother-option ${
                        selectedMotherEmail.toLowerCase() === m.key
                          ? "selected"
                          : ""
                      }`}
                      onClick={() => {
                        onSelectMotherEmail(m.correo);
                        setDropdownOpen(false);
                      }}
                    >
                      <div className="mother-opt-main">
                        <span className="mother-opt-email">{m.correo}</span>
                        <span className="mother-opt-service">{m.servicio}</span>
                      </div>
                      <span className={`quota-pill quota-${m.quotaStatus}`}>
                        {m.ocupados}/{m.cupos_max} ·{" "}
                        {m.isFull ? "LLENO" : `${m.libres} libre${m.libres === 1 ? "" : "s"}`}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {hasAnyFilter && (
          <button
            type="button"
            className="reset-filters-btn"
            onClick={() => {
              onSearchChange("");
              onStatusFilterChange("all");
              onToggleDebt(false);
              onSelectMotherEmail("");
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Banner resumen de cupos cuando se selecciona un correo madre específico */}
      {activeMother && (
        <div className={`mother-active-banner quota-bg-${activeMother.quotaStatus}`}>
          <div className="mother-banner-info">
            <div className="mother-banner-top">
              <strong>{activeMother.correo}</strong>
              <span className={`quota-pill quota-${activeMother.quotaStatus}`}>
                {activeMother.ocupados}/{activeMother.cupos_max} perfiles ocupados
              </span>
            </div>
            <p className="mother-banner-sub">
              {activeMother.isOverCapacity ? (
                <>
                  <AlertTriangle size={13} /> Sobrecupo detectado (
                  {activeMother.ocupados - activeMother.cupos_max} extra).
                </>
              ) : activeMother.isFull ? (
                <>Cuenta completa · 0 cupos disponibles.</>
              ) : (
                <>
                  Quedan <strong>{activeMother.libres}</strong>{" "}
                  {activeMother.libres === 1 ? "cupo libre" : "cupos libres"} en este
                  correo ({activeMother.servicio}).
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            className="btn-assign-mini"
            onClick={() => onAssignToMother(activeMother)}
          >
            <UserPlus size={14} />
            <span>Asignar aquí</span>
          </button>
        </div>
      )}
    </section>
  );
}
