import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Plus,
  Inbox,
  AlertCircle,
  RefreshCw,
  ArrowUpDown,
  CheckCircle2,
} from "lucide-react";
import PinLockScreen from "./components/PinLockScreen";
import KpiHeader from "./components/KpiHeader";
import SearchAndFilters from "./components/SearchAndFilters";
import ClientCard from "./components/ClientCard";
import NewSaleModal from "./components/NewSaleModal";
import ConfirmDeleteModal from "./components/ConfirmDeleteModal";
import {
  fetchSubscriptions,
  createSubscription,
  renewSubscription,
  deleteSubscription,
  normalizeSubscriptionRecord,
} from "./services/api";
import { getTodayISO, normalizeSearchText } from "./utils/formatters";

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem("novastream_auth") === "true";
  });

  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [lastSynced, setLastSynced] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [sortBy, setSortBy] = useState("urgency"); // "urgency" | "recent"

  const [isNewSaleOpen, setIsNewSaleOpen] = useState(false);
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);
  const [busyCardId, setBusyCardId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState(null);
  const lastFetchTimeRef = useRef(0);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = "success") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  const loadSubscriptions = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsRefreshing(true);
    }
    setFetchError("");

    try {
      const records = await fetchSubscriptions();
      setItems(records);
      lastFetchTimeRef.current = Date.now();
      const now = new Date();
      setLastSynced(
        now.toLocaleTimeString("es-VE", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    } catch (err) {
      const msg = err?.message || "No se pudo conectar con Google Apps Script.";
      setFetchError(msg);
      if (silent) {
        showToast(msg, "error");
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isAuthenticated) {
      loadSubscriptions();
    }
  }, [isAuthenticated, loadSubscriptions]);

  // Refresco suave al volver desde WhatsApp u otra app en el móvil
  useEffect(() => {
    if (!isAuthenticated) return;
    const handleVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastFetchTimeRef.current > 30000
      ) {
        loadSubscriptions({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isAuthenticated, loadSubscriptions]);

  const handleLockSession = () => {
    sessionStorage.removeItem("novastream_auth");
    setIsAuthenticated(false);
  };

  const stats = useMemo(() => {
    let activeCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;
    let totalRevenueBs = 0;

    for (const item of items) {
      if (item.status === "active") activeCount++;
      else if (item.status === "expiring") expiringCount++;
      else expiredCount++;

      totalRevenueBs += Number(item.precio_bs) || 0;
    }

    return {
      totalCount: items.length,
      activeCount,
      expiringCount,
      expiredCount,
      totalRevenueBs,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const normQuery = normalizeSearchText(searchQuery);
    const queryDigits = searchQuery.replace(/\D/g, "");
    const queryDigitsNoZero = queryDigits.startsWith("0")
      ? queryDigits.slice(1)
      : queryDigits;

    const filtered = items.filter((item) => {
      if (activeTab !== "all" && item.status !== activeTab) {
        return false;
      }

      if (!normQuery) return true;

      const haystack = normalizeSearchText(
        `${item.cliente} ${item.whatsapp} ${item.cuenta_asignada} ${item.servicio}`
      );
      if (haystack.includes(normQuery)) return true;

      // Permite buscar "0414..." y coincidir con "58414..."
      if (queryDigitsNoZero.length >= 3 && item.whatsapp.includes(queryDigitsNoZero)) {
        return true;
      }

      return false;
    });

    const sorted = [...filtered];
    if (sortBy === "urgency") {
      sorted.sort((a, b) => a.diasRestantes - b.diasRestantes);
    } else {
      sorted.reverse();
    }

    return sorted;
  }, [items, activeTab, searchQuery, sortBy]);

  const handleCreateSale = async (formData) => {
    setIsSubmittingSale(true);
    try {
      const tempId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `ns-${Date.now()}`;

      await createSubscription({ ...formData, id: tempId });

      // Actualización optimista inmediata + sincronización con Google Sheets
      const optimisticRecord = normalizeSubscriptionRecord({
        ...formData,
        id: tempId,
      });
      setItems((prev) => [optimisticRecord, ...prev]);
      setIsNewSaleOpen(false);
      showToast("Nueva venta registrada con éxito");

      loadSubscriptions({ silent: true });
    } catch (err) {
      showToast(
        err?.message || "Error al guardar la venta en Apps Script",
        "error"
      );
    } finally {
      setIsSubmittingSale(false);
    }
  };

  const handleRenewClient = async (item) => {
    if (busyCardId) return;
    setBusyCardId(item.id);

    try {
      await renewSubscription(item.id, 30);

      const today = getTodayISO();
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? normalizeSubscriptionRecord({
                ...row,
                fecha_inicio: today,
                dias_duracion: 30,
              })
            : row
        )
      );

      showToast(`${item.cliente} renovado por +30 días`);
      loadSubscriptions({ silent: true });
    } catch (err) {
      showToast(
        err?.message || "No se pudo renovar la suscripción",
        "error"
      );
    } finally {
      setBusyCardId(null);
    }
  };

  const handleConfirmDelete = async (item) => {
    setIsDeleting(true);
    try {
      await deleteSubscription(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setDeleteTarget(null);
      showToast(`Suscripción de ${item.cliente} eliminada`);
      loadSubscriptions({ silent: true });
    } catch (err) {
      showToast(
        err?.message || "No se pudo eliminar el registro",
        "error"
      );
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isAuthenticated) {
    return <PinLockScreen onUnlock={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="app-shell">
      <div className="ambient-glow" aria-hidden="true" />

      <div className="app-container">
        <KpiHeader
          stats={stats}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onRefresh={() => loadSubscriptions()}
          isRefreshing={isRefreshing}
          onLock={handleLockSession}
          lastSynced={lastSynced}
        />

        <SearchAndFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          stats={stats}
        />

        <div className="list-toolbar">
          <span className="results-count">
            {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "suscripción" : "suscripciones"}
          </span>
          <button
            type="button"
            className="sort-toggle"
            onClick={() =>
              setSortBy((prev) => (prev === "urgency" ? "recent" : "urgency"))
            }
          >
            <ArrowUpDown size={13} />
            <span>
              {sortBy === "urgency" ? "Orden: Vencimiento" : "Orden: Recientes"}
            </span>
          </button>
        </div>

        <main className="cards-list">
          {isLoading ? (
            <div className="skeleton-list" aria-label="Cargando suscripciones">
              {[1, 2, 3].map((n) => (
                <div key={n} className="skeleton-card">
                  <div className="sk-line sk-w60" />
                  <div className="sk-line sk-w40" />
                  <div className="sk-grid">
                    <div className="sk-box" />
                    <div className="sk-box" />
                  </div>
                  <div className="sk-actions" />
                </div>
              ))}
            </div>
          ) : fetchError && items.length === 0 ? (
            <div className="state-card state-error">
              <AlertCircle size={32} className="state-icon-error" />
              <h3>Error de sincronización</h3>
              <p>{fetchError}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => loadSubscriptions()}
              >
                <RefreshCw size={16} />
                <span>Reintentar conexión</span>
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="state-card">
              <Inbox size={34} className="state-icon" />
              <h3>
                {items.length === 0
                  ? "Aún no hay suscripciones"
                  : "Sin resultados para este filtro"}
              </h3>
              <p>
                {items.length === 0
                  ? "Toca el botón + para registrar tu primera venta o pegar un pedido de WhatsApp."
                  : "Prueba con otro término de búsqueda o cambia de pestaña."}
              </p>
              {items.length > 0 && (searchQuery || activeTab !== "all") && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveTab("all");
                  }}
                >
                  Ver todos los clientes
                </button>
              )}
            </div>
          ) : (
            filteredItems.map((item) => (
              <ClientCard
                key={item.id}
                item={item}
                onRenew={handleRenewClient}
                onRequestDelete={setDeleteTarget}
                isBusy={busyCardId === item.id}
              />
            ))
          )}
        </main>
      </div>

      {/* Botón Flotante "+" Cian */}
      <button
        type="button"
        className="fab-add"
        onClick={() => setIsNewSaleOpen(true)}
        aria-label="Nueva Venta"
        title="Nueva Venta"
      >
        <Plus size={28} strokeWidth={2.6} />
      </button>

      {/* Modal Nueva Venta */}
      {isNewSaleOpen && (
        <NewSaleModal
          isOpen={isNewSaleOpen}
          onClose={() => setIsNewSaleOpen(false)}
          onSubmit={handleCreateSale}
          isSubmitting={isSubmittingSale}
        />
      )}

      {/* Modal Confirmar Eliminación */}
      <ConfirmDeleteModal
        item={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />

      {/* Notificación flotante (Toast) */}
      {toast && (
        <div className={`toast-banner toast-${toast.type}`} role="status">
          {toast.type === "error" ? (
            <AlertCircle size={17} />
          ) : (
            <CheckCircle2 size={17} />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
