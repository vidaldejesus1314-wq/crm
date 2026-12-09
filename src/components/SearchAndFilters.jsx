import React from "react";
import { Search, X } from "lucide-react";

const TABS = [
  { id: "all", label: "Todos", countKey: "totalCount" },
  { id: "expiring", label: "Por Vencer", countKey: "expiringCount", dot: "yellow" },
  { id: "expired", label: "Vencidos", countKey: "expiredCount", dot: "red" },
  { id: "active", label: "Activos", countKey: "activeCount", dot: "green" },
];

export default function SearchAndFilters({
  searchQuery,
  onSearchChange,
  activeTab,
  onTabChange,
  stats,
}) {
  return (
    <section className="filters-section" aria-label="Búsqueda y filtros">
      <div className="search-box">
        <Search size={18} className="search-icon" />
        <input
          type="search"
          className="search-input"
          placeholder="Buscar cliente, WhatsApp o correo/perfil..."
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

      <div className="filter-tabs" role="tablist" aria-label="Filtrar por estado">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = stats[tab.countKey] ?? 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`filter-tab ${isActive ? "active" : ""}`}
              onClick={() => onTabChange(tab.id)}
            >
              {tab.dot && <span className={`tab-dot dot-${tab.dot}`} />}
              <span>{tab.label}</span>
              <span className="tab-count">{count}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
