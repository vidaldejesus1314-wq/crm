import React from "react";
import {
  Wallet,
  AlertCircle,
  CheckCircle2,
  CalendarClock,
  RefreshCw,
  Lock,
  Users,
  Layers,
  Tag,
  Code2,
} from "lucide-react";
import { formatCurrencyBs } from "../utils/formatters.js";

export default function KpiHeader({
  metrics,
  activeView,
  onViewChange,
  hasActiveFilters,
  onlyWithDebt,
  onToggleDebtFilter,
  statusFilter,
  onSelectStatusFilter,
  onRefresh,
  isRefreshing,
  onLock,
  lastSynced,
  backendVersion,
  onOpenScriptModal,
  motherAccountsCount,
  fullMothersCount,
  catalogCount,
}) {
  return (
    <header className="top-section">
      <div className="app-topbar">
        <div className="brand-block">
          <div className="brand-logo" aria-hidden="true">
            <span>N</span>
          </div>
          <div>
            <div className="brand-title-row">
              <h1 className="brand-title">NOVASTREAM</h1>
              <span className="brand-badge">Control v2</span>
            </div>
            <p className="brand-sync-text">
              <span className={`sync-dot ${isRefreshing ? "syncing" : ""}`} />
              {isRefreshing
                ? "Sincronizando con Google Sheets..."
                : lastSynced
                ? `En línea · ${lastSynced}`
                : "Conectado en tiempo real"}
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className={`icon-btn script-btn ${
              backendVersion < 2 ? "needs-upgrade" : ""
            }`}
            onClick={onOpenScriptModal}
            title="Código Google Apps Script v2"
            aria-label="Código Google Apps Script v2"
          >
            <Code2 size={17} />
            {backendVersion < 2 && <span className="pulse-badge" />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Actualizar datos"
            aria-label="Actualizar datos"
          >
            <RefreshCw size={17} className={isRefreshing ? "spin" : ""} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onLock}
            title="Bloquear pantalla"
            aria-label="Bloquear pantalla"
          >
            <Lock size={17} />
          </button>
        </div>
      </div>

      {backendVersion < 2 && (
        <div className="upgrade-banner">
          <div className="upgrade-banner-text">
            <strong>⚡ Apps Script v2 disponible:</strong> Actualiza tu{" "}
            <code>Código.gs</code> en 1 clic para guardar deudas, bitácora y
            catálogo directamente en nuevas columnas de Google Sheets.
          </div>
          <button
            type="button"
            className="upgrade-banner-btn"
            onClick={onOpenScriptModal}
          >
            Copiar Script v2
          </button>
        </div>
      )}

      {/* Navegación principal del CRM */}
      <nav className="main-nav" aria-label="Secciones principales">
        <button
          type="button"
          className={`main-nav-btn ${activeView === "clients" ? "active" : ""}`}
          onClick={() => onViewChange("clients")}
        >
          <Users size={15} />
          <span>Clientes</span>
          <span className="nav-pill">{metrics.totalCount}</span>
        </button>

        <button
          type="button"
          className={`main-nav-btn ${activeView === "mothers" ? "active" : ""}`}
          onClick={() => onViewChange("mothers")}
        >
          <Layers size={15} />
          <span>Cuentas Madre</span>
          <span
            className={`nav-pill ${fullMothersCount > 0 ? "pill-warn" : ""}`}
          >
            {motherAccountsCount}
          </span>
        </button>

        <button
          type="button"
          className={`main-nav-btn ${activeView === "catalog" ? "active" : ""}`}
          onClick={() => onViewChange("catalog")}
        >
          <Tag size={15} />
          <span>Precios y Servicios</span>
          <span className="nav-pill">{catalogCount}</span>
        </button>
      </nav>

      {/* Panel de 4 Métricas Reales Dinámicas */}
      {activeView !== "catalog" && (
        <section className="kpi-grid-v2" aria-label="Métricas del negocio en tiempo real">
          <div className="kpi-card kpi-cyan">
            <div className="kpi-top">
              <span className="kpi-label">Total Cobrado del Mes</span>
              <Wallet size={15} className="kpi-icon" />
            </div>
            <div className="kpi-value kpi-value-money">
              {formatCurrencyBs(metrics.totalCobradoMesBs)}
            </div>
            <div className="kpi-sub">
              {hasActiveFilters ? "Según filtro aplicado" : "Ingresos registrados este mes"}
            </div>
          </div>

          <button
            type="button"
            className={`kpi-card ${
              metrics.deudaTotalBs > 0 ? "kpi-red-debt" : "kpi-neutral"
            } ${onlyWithDebt ? "is-selected" : ""}`}
            onClick={() => {
              if (activeView !== "clients") onViewChange("clients");
              onToggleDebtFilter();
            }}
          >
            <div className="kpi-top">
              <span className="kpi-label">Deudas por Cobrar</span>
              <AlertCircle size={15} className="kpi-icon" />
            </div>
            <div
              className={`kpi-value kpi-value-money ${
                metrics.deudaTotalBs > 0 ? "text-debt" : ""
              }`}
            >
              {formatCurrencyBs(metrics.deudaTotalBs)}
            </div>
            <div className="kpi-sub">
              {metrics.clientesConDeuda > 0
                ? `${metrics.clientesConDeuda} ${
                    metrics.clientesConDeuda === 1
                      ? "cliente con deuda"
                      : "clientes con deuda"
                  }`
                : "0 Bs en la calle · Al día"}
            </div>
          </button>

          <button
            type="button"
            className={`kpi-card kpi-green ${
              statusFilter === "active" ? "is-selected" : ""
            }`}
            onClick={() => {
              if (activeView !== "clients") onViewChange("clients");
              onSelectStatusFilter(statusFilter === "active" ? "all" : "active");
            }}
          >
            <div className="kpi-top">
              <span className="kpi-label">Clientes Activos</span>
              <CheckCircle2 size={15} className="kpi-icon" />
            </div>
            <div className="kpi-value">{metrics.clientesActivos}</div>
            <div className="kpi-sub">
              {metrics.porVencerCount} por vencer · {metrics.vencidosCount} vencidos
            </div>
          </button>

          <button
            type="button"
            className={`kpi-card kpi-yellow ${
              statusFilter === "week" ? "is-selected" : ""
            }`}
            onClick={() => {
              if (activeView !== "clients") onViewChange("clients");
              onSelectStatusFilter(statusFilter === "week" ? "all" : "week");
            }}
          >
            <div className="kpi-top">
              <span className="kpi-label">Renovaciones Semana</span>
              <CalendarClock size={15} className="kpi-icon" />
            </div>
            <div className="kpi-value">{metrics.porRenovarSemana}</div>
            <div className="kpi-sub">
              Vencen en 7d ·{" "}
              <span className="cyan-text">
                ✓ {metrics.renovadasEstaSemana} hechas
              </span>
            </div>
          </button>
        </section>
      )}
    </header>
  );
}
