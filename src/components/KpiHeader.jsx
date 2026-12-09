import React from "react";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Wallet,
  RefreshCw,
  Lock,
} from "lucide-react";
import { formatCurrencyBs } from "../utils/formatters";

export default function KpiHeader({
  stats,
  activeTab,
  onSelectTab,
  onRefresh,
  isRefreshing,
  onLock,
  lastSynced,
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
              <span className="brand-badge">Control</span>
            </div>
            <p className="brand-sync-text">
              <span className={`sync-dot ${isRefreshing ? "syncing" : ""}`} />
              {isRefreshing
                ? "Sincronizando con Sheets..."
                : lastSynced
                ? `En línea · ${lastSynced}`
                : "Conectado en tiempo real"}
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Actualizar datos"
            aria-label="Actualizar datos"
          >
            <RefreshCw size={18} className={isRefreshing ? "spin" : ""} />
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

      <section className="kpi-grid" aria-label="Indicadores clave">
        <button
          type="button"
          className={`kpi-card kpi-green ${activeTab === "active" ? "is-selected" : ""}`}
          onClick={() => onSelectTab(activeTab === "active" ? "all" : "active")}
        >
          <div className="kpi-top">
            <span className="kpi-label">Activos</span>
            <CheckCircle2 size={15} className="kpi-icon" />
          </div>
          <div className="kpi-value">{stats.activeCount}</div>
        </button>

        <button
          type="button"
          className={`kpi-card kpi-yellow ${activeTab === "expiring" ? "is-selected" : ""}`}
          onClick={() => onSelectTab(activeTab === "expiring" ? "all" : "expiring")}
        >
          <div className="kpi-top">
            <span className="kpi-label">Por vencer</span>
            <Clock size={15} className="kpi-icon" />
          </div>
          <div className="kpi-value">{stats.expiringCount}</div>
        </button>

        <button
          type="button"
          className={`kpi-card kpi-red ${activeTab === "expired" ? "is-selected" : ""}`}
          onClick={() => onSelectTab(activeTab === "expired" ? "all" : "expired")}
        >
          <div className="kpi-top">
            <span className="kpi-label">Vencidos</span>
            <AlertTriangle size={15} className="kpi-icon" />
          </div>
          <div className="kpi-value">{stats.expiredCount}</div>
        </button>

        <button
          type="button"
          className="kpi-card kpi-cyan"
          onClick={() => onSelectTab("all")}
        >
          <div className="kpi-top">
            <span className="kpi-label">Ingresos (Bs)</span>
            <Wallet size={15} className="kpi-icon" />
          </div>
          <div className="kpi-value kpi-value-money">
            {formatCurrencyBs(stats.totalRevenueBs)}
          </div>
        </button>
      </section>
    </header>
  );
}
