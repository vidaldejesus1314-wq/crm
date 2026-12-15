import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import {
  Plus,
  Inbox,
  AlertCircle,
  RefreshCw,
  ArrowUpDown,
  CheckCircle2,
} from "lucide-react";
import { DEFAULT_CATALOG } from "./config.js";
import PinLockScreen from "./components/PinLockScreen.jsx";
import KpiHeader from "./components/KpiHeader.jsx";
import SearchAndFilters from "./components/SearchAndFilters.jsx";
import ClientCard from "./components/ClientCard.jsx";
import ClientTable from "./components/ClientTable.jsx";
import ClientDrawerModal from "./components/ClientDrawerModal.jsx";
import MotherAccountsView from "./components/MotherAccountsView.jsx";
import CatalogManagerView from "./components/CatalogManagerView.jsx";
import ConfirmDeleteModal from "./components/ConfirmDeleteModal.jsx";
import AppsScriptUpgradeModal from "./components/AppsScriptUpgradeModal.jsx";
import {
  fetchCRMData,
  createSubscription,
  updateSubscription,
  renewSubscriptionQuick,
  deleteSubscription,
  saveCatalogToCloud,
  saveMotherAccountToCloud,
  normalizeSubscriptionRecord,
} from "./services/api.js";
import {
  buildAutomaticUpdateHistory,
  buildMotherAccountsSummary,
  computeRealTimeMetrics,
  extractEmails,
  getTodayISO,
  isWithinPastDays,
  normalizeSearchText,
} from "./utils/formatters.js";

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem("novastream_auth") === "true";
  });

  const [items, setItems] = useState([]);
  const [catalog, setCatalog] = useState(DEFAULT_CATALOG);
  const [motherConfigs, setMotherConfigs] = useState([]);
  const [backendVersion, setBackendVersion] = useState(2);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [lastSynced, setLastSynced] = useState("");

  // Navegación principal y modo de vista (Tarjetas vs Tabla)
  const [activeView, setActiveView] = useState("clients"); // "clients" | "mothers" | "catalog"
  const [viewMode, setViewMode] = useState(() => {
    return localStorage.getItem("novastream_view_mode") || "cards";
  });

  // Filtros dinámicos combinables
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "recent" | "expiring" | "expired" | "active" | "week"
  const [onlyWithDebt, setOnlyWithDebt] = useState(false);
  const [selectedMotherEmail, setSelectedMotherEmail] = useState("");
  const [sortBy, setSortBy] = useState("urgency"); // "urgency" | "recent"

  // Estado del Drawer Crear / Editar / Bitácora
  const [drawerState, setDrawerState] = useState({
    isOpen: false,
    mode: "create",
    initialTab: "form",
    client: null,
    prefill: null,
  });
  const [isSubmittingDrawer, setIsSubmittingDrawer] = useState(false);
  const [isSavingCatalog, setIsSavingCatalog] = useState(false);

  const [busyCardId, setBusyCardId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isScriptModalOpen, setIsScriptModalOpen] = useState(false);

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

  const handleViewModeChange = (mode) => {
    setViewMode(mode);
    localStorage.setItem("novastream_view_mode", mode);
  };

  const loadCRM = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setIsRefreshing(true);
      setFetchError("");

      try {
        const data = await fetchCRMData();
        setItems(data.records);
        setCatalog(data.catalog);
        setMotherConfigs(data.motherAccounts);
        setBackendVersion(data.backendVersion);

        lastFetchTimeRef.current = Date.now();
        const now = new Date();
        setLastSynced(
          now.toLocaleTimeString("es-VE", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      } catch (err) {
        const msg =
          err?.message || "No se pudo conectar con Google Apps Script.";
        setFetchError(msg);
        if (silent) showToast(msg, "error");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (isAuthenticated) {
      loadCRM();
    }
  }, [isAuthenticated, loadCRM]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const handleVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastFetchTimeRef.current > 30000
      ) {
        loadCRM({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [isAuthenticated, loadCRM]);

  const handleLockSession = () => {
    sessionStorage.removeItem("novastream_auth");
    setIsAuthenticated(false);
  };

  // Resumen en tiempo real de todas las Cuentas Madre
  const motherAccounts = useMemo(
    () => buildMotherAccountsSummary(items, catalog, motherConfigs),
    [items, catalog, motherConfigs]
  );

  const fullMothersCount = useMemo(
    () => motherAccounts.filter((m) => m.isFull).length,
    [motherAccounts]
  );

  const isClientRecent = useCallback((item) => {
    if (isWithinPastDays(item.fecha_inicio, 7)) return true;
    if (item.ultimo_pago_fecha && isWithinPastDays(item.ultimo_pago_fecha, 7)) {
      return true;
    }
    return false;
  }, []);

  // Paso 1 de filtrado: Búsqueda multicriterio + Correo Cuenta Madre
  const baseMatchedItems = useMemo(() => {
    const normQuery = normalizeSearchText(searchQuery);
    const queryDigits = searchQuery.replace(/\D/g, "");
    const queryDigitsNoZero = queryDigits.startsWith("0")
      ? queryDigits.slice(1)
      : queryDigits;
    const targetEmailKey = selectedMotherEmail.trim().toLowerCase();

    return items.filter((item) => {
      if (targetEmailKey) {
        const itemEmails = extractEmails(
          item.correo_cuenta || item.cuenta_asignada
        ).map((e) => e.toLowerCase());
        if (!itemEmails.includes(targetEmailKey)) return false;
      }

      if (!normQuery) return true;

      const haystack = normalizeSearchText(
        `${item.cliente} ${item.whatsapp} ${item.correo_cuenta} ${item.cuenta_asignada} ${item.servicio} ${item.proveedor} ${item.referencia} ${item.notas}`
      );
      if (haystack.includes(normQuery)) return true;

      if (
        queryDigitsNoZero.length >= 3 &&
        item.whatsapp.includes(queryDigitsNoZero)
      ) {
        return true;
      }

      return false;
    });
  }, [items, searchQuery, selectedMotherEmail]);

  // Contadores en tiempo real para la barra de filtros rápidos
  const filterCounts = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    let recent = 0;
    let withDebt = 0;

    for (const item of baseMatchedItems) {
      if (item.status === "active") active++;
      else if (item.status === "expiring") expiring++;
      else expired++;

      if (isClientRecent(item)) recent++;
      if (Number(item.deuda_pendiente) > 0) withDebt++;
    }

    return {
      all: baseMatchedItems.length,
      active,
      expiring,
      expired,
      recent,
      withDebt,
    };
  }, [baseMatchedItems, isClientRecent]);

  // Paso 2 de filtrado: Estado + Deuda + Ordenamiento
  const filteredItems = useMemo(() => {
    const list = baseMatchedItems.filter((item) => {
      if (onlyWithDebt && !(Number(item.deuda_pendiente) > 0)) {
        return false;
      }

      if (statusFilter === "active") return item.status === "active";
      if (statusFilter === "expiring") return item.status === "expiring";
      if (statusFilter === "expired") return item.status === "expired";
      if (statusFilter === "recent") return isClientRecent(item);
      if (statusFilter === "week") {
        return item.diasRestantes >= 0 && item.diasRestantes <= 7;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "urgency") {
      sorted.sort((a, b) => a.diasRestantes - b.diasRestantes);
    } else {
      sorted.reverse();
    }
    return sorted;
  }, [baseMatchedItems, onlyWithDebt, statusFilter, sortBy, isClientRecent]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== "all" ||
    onlyWithDebt ||
    Boolean(selectedMotherEmail);

  // Panel de Métricas Reales calculado dinámicamente según filtros aplicados
  const displayedMetrics = useMemo(() => {
    const targetRecords =
      activeView === "clients" ? filteredItems : items;
    const computed = computeRealTimeMetrics(targetRecords);
    return {
      ...computed,
      totalCount: items.length,
    };
  }, [activeView, filteredItems, items]);

  // Acciones de apertura de Drawer
  const openCreateModal = (prefill = null) => {
    setDrawerState({
      isOpen: true,
      mode: "create",
      initialTab: "form",
      client: null,
      prefill,
    });
  };

  const openEditModal = (clientItem, initialTab = "form") => {
    setDrawerState({
      isOpen: true,
      mode: "edit",
      initialTab,
      client: clientItem,
      prefill: null,
    });
  };

  const closeDrawer = () => {
    setDrawerState((prev) => ({ ...prev, isOpen: false }));
  };

  // Crear nueva venta
  const handleCreateSale = async (formData) => {
    setIsSubmittingDrawer(true);
    try {
      const created = await createSubscription(formData);
      setItems((prev) => [created, ...prev]);
      closeDrawer();
      showToast("✓ Nueva venta registrada");
      loadCRM({ silent: true });
    } catch (err) {
      showToast(err?.message || "Error al guardar la venta", "error");
    } finally {
      setIsSubmittingDrawer(false);
    }
  };

  // Editar registro completo o Edición rápida en línea (Inline Edit)
  const handleUpdateClient = async (
    prevClient,
    patchFields,
    options = {}
  ) => {
    if (!options.inline) setIsSubmittingDrawer(true);
    try {
      const mergedDraft = normalizeSubscriptionRecord({
        ...prevClient,
        ...patchFields,
        id: prevClient.id,
      });

      const autoEntries = buildAutomaticUpdateHistory(prevClient, mergedDraft);
      const prevHist = Array.isArray(prevClient.historial)
        ? prevClient.historial
        : [];
      const nextHistorial =
        autoEntries.length > 0 ? [...autoEntries, ...prevHist] : prevHist;

      const paidMore =
        Number(mergedDraft.monto_abonado) > Number(prevClient.monto_abonado);

      const finalDraft = {
        ...mergedDraft,
        ultimo_pago_fecha: paidMore
          ? getTodayISO()
          : mergedDraft.ultimo_pago_fecha,
        historial: nextHistorial,
      };

      // Actualización optimista instantánea
      const optimistic = normalizeSubscriptionRecord(finalDraft);
      setItems((prev) =>
        prev.map((row) => (row.id === prevClient.id ? optimistic : row))
      );

      if (options.keepOpenOnHistory) {
        setDrawerState((prev) => ({ ...prev, client: optimistic }));
      } else if (!options.inline) {
        closeDrawer();
      }

      await updateSubscription(prevClient.id, finalDraft);
      showToast("✓ Guardado");
      loadCRM({ silent: true });
    } catch (err) {
      showToast(err?.message || "Error al guardar cambios", "error");
      loadCRM({ silent: true });
    } finally {
      if (!options.inline) setIsSubmittingDrawer(false);
    }
  };

  const handleInlineSave = async (clientItem, patch) => {
    await handleUpdateClient(clientItem, patch, { inline: true });
  };

  const handleAddBitacoraNote = async (clientItem, noteEntry) => {
    setIsSubmittingDrawer(true);
    try {
      const prevHist = Array.isArray(clientItem.historial)
        ? clientItem.historial
        : [];
      const nextFields = {
        ...clientItem,
        historial: [noteEntry, ...prevHist],
      };
      const updated = await updateSubscription(clientItem.id, nextFields);
      setItems((prev) =>
        prev.map((row) => (row.id === clientItem.id ? updated : row))
      );
      setDrawerState((prev) => ({ ...prev, client: updated }));
      showToast("✓ Nota agregada a la bitácora");
    } catch (err) {
      showToast(err?.message || "No se pudo guardar la nota", "error");
    } finally {
      setIsSubmittingDrawer(false);
    }
  };

  // Renovación Rápida (+30 días / +3 meses) en 1 toque
  const handleQuickRenew = async (item, extraDays = 30) => {
    if (busyCardId) return;
    setBusyCardId(item.id);

    try {
      const updated = await renewSubscriptionQuick(item, extraDays);
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? updated : row))
      );

      const label = extraDays === 90 ? "+3 meses" : `+${extraDays} días`;
      showToast(`✓ ${item.cliente} renovado (${label}) · Deuda en 0 Bs`);
      loadCRM({ silent: true });
    } catch (err) {
      showToast(err?.message || "No se pudo renovar la suscripción", "error");
    } finally {
      setBusyCardId(null);
    }
  };

  // Eliminar cliente
  const handleConfirmDelete = async (item) => {
    setIsDeleting(true);
    try {
      await deleteSubscription(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setDeleteTarget(null);
      showToast(`Registro de ${item.cliente} eliminado`);
      loadCRM({ silent: true });
    } catch (err) {
      showToast(err?.message || "No se pudo eliminar el registro", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  // Guardar Catálogo "Precios y Servicios"
  const handleSaveCatalog = async (nextCatalog) => {
    setIsSavingCatalog(true);
    try {
      setCatalog(nextCatalog);
      const res = await saveCatalogToCloud(nextCatalog);
      showToast(
        res.syncedCloud
          ? "✓ Catálogo sincronizado con Google Sheets"
          : "✓ Catálogo guardado (actualiza Código.gs v2 para nube)"
      );
    } catch (err) {
      showToast(err?.message || "Error al guardar catálogo", "error");
    } finally {
      setIsSavingCatalog(false);
    }
  };

  // Guardar configuración de Cuenta Madre
  const handleUpdateMotherConfig = async (cfg) => {
    try {
      const res = await saveMotherAccountToCloud(cfg);
      if (res?.list) {
        setMotherConfigs(res.list);
      }
      showToast("✓ Cuenta madre actualizada");
    } catch (err) {
      showToast(err?.message || "Error al guardar cuenta madre", "error");
    }
  };

  const handleFilterByMotherEmail = (correo) => {
    setSelectedMotherEmail(correo);
    setActiveView("clients");
  };

  if (!isAuthenticated) {
    return <PinLockScreen onUnlock={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="app-shell">
      <div className="ambient-glow" aria-hidden="true" />

      <div
        className={`app-container ${
          viewMode === "table" && activeView === "clients" ? "is-wide" : ""
        }`}
      >
        <KpiHeader
          metrics={displayedMetrics}
          activeView={activeView}
          onViewChange={setActiveView}
          hasActiveFilters={hasActiveFilters}
          onlyWithDebt={onlyWithDebt}
          onToggleDebtFilter={() => setOnlyWithDebt((v) => !v)}
          statusFilter={statusFilter}
          onSelectStatusFilter={setStatusFilter}
          onRefresh={() => loadCRM()}
          isRefreshing={isRefreshing}
          onLock={handleLockSession}
          lastSynced={lastSynced}
          backendVersion={backendVersion}
          onOpenScriptModal={() => setIsScriptModalOpen(true)}
          motherAccountsCount={motherAccounts.length}
          fullMothersCount={fullMothersCount}
          catalogCount={catalog.length}
        />

        {activeView === "mothers" ? (
          <MotherAccountsView
            motherAccounts={motherAccounts}
            onUpdateMotherConfig={handleUpdateMotherConfig}
            onEditClient={openEditModal}
            onAssignNewClient={(prefill) => openCreateModal(prefill)}
            onViewClientsInEmail={handleFilterByMotherEmail}
          />
        ) : activeView === "catalog" ? (
          <CatalogManagerView
            catalog={catalog}
            onSaveCatalog={handleSaveCatalog}
            isSaving={isSavingCatalog}
          />
        ) : (
          <>
            <SearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onlyWithDebt={onlyWithDebt}
              onToggleDebt={setOnlyWithDebt}
              selectedMotherEmail={selectedMotherEmail}
              onSelectMotherEmail={setSelectedMotherEmail}
              motherAccounts={motherAccounts}
              counts={filterCounts}
              viewMode={viewMode}
              onViewModeChange={handleViewModeChange}
              onAssignToMother={(m) =>
                openCreateModal({
                  correo_cuenta: m.correo,
                  servicio: m.servicio,
                  proveedor: m.proveedor,
                })
              }
            />

            <div className="list-toolbar">
              <span className="results-count">
                Mostrando <strong>{filteredItems.length}</strong> de{" "}
                {items.length}{" "}
                {items.length === 1 ? "suscripción" : "suscripciones"}
              </span>
              <button
                type="button"
                className="sort-toggle"
                onClick={() =>
                  setSortBy((prev) =>
                    prev === "urgency" ? "recent" : "urgency"
                  )
                }
              >
                <ArrowUpDown size={13} />
                <span>
                  {sortBy === "urgency"
                    ? "Orden: Vencimiento"
                    : "Orden: Recientes"}
                </span>
              </button>
            </div>

            <main className="cards-list">
              {isLoading ? (
                <div
                  className="skeleton-list"
                  aria-label="Cargando suscripciones"
                >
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
                    onClick={() => loadCRM()}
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
                      : "Sin resultados para los filtros activos"}
                  </h3>
                  <p>
                    {items.length === 0
                      ? "Toca el botón + para registrar tu primera venta o pegar un pedido desde WhatsApp."
                      : "Prueba limpiando la búsqueda o cambiando los filtros seleccionados."}
                  </p>
                  {items.length > 0 && hasActiveFilters && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("all");
                        setOnlyWithDebt(false);
                        setSelectedMotherEmail("");
                      }}
                    >
                      Mostrar todos los clientes
                    </button>
                  )}
                </div>
              ) : viewMode === "table" ? (
                <ClientTable
                  items={filteredItems}
                  motherAccounts={motherAccounts}
                  onEdit={openEditModal}
                  onInlineSave={handleInlineSave}
                  onRenew={handleQuickRenew}
                  onRequestDelete={setDeleteTarget}
                  onFilterByMother={handleFilterByMotherEmail}
                  busyCardId={busyCardId}
                />
              ) : (
                filteredItems.map((item) => (
                  <ClientCard
                    key={item.id}
                    item={item}
                    motherAccounts={motherAccounts}
                    onEdit={openEditModal}
                    onInlineSave={handleInlineSave}
                    onRenew={handleQuickRenew}
                    onRequestDelete={setDeleteTarget}
                    onFilterByMother={handleFilterByMotherEmail}
                    isBusy={busyCardId === item.id}
                  />
                ))
              )}
            </main>
          </>
        )}
      </div>

      {/* Botón Flotante "+" Cian */}
      <button
        type="button"
        className="fab-add"
        onClick={() => openCreateModal(null)}
        aria-label="Nueva Venta"
        title="Nueva Venta"
      >
        <Plus size={28} strokeWidth={2.6} />
      </button>

      {/* Panel / Modal Completo de Creación, Edición y Bitácora */}
      <ClientDrawerModal
        isOpen={drawerState.isOpen}
        mode={drawerState.mode}
        initialTab={drawerState.initialTab}
        client={drawerState.client}
        prefill={drawerState.prefill}
        catalog={catalog}
        motherAccounts={motherAccounts}
        onClose={closeDrawer}
        onSaveCreate={handleCreateSale}
        onSaveEdit={handleUpdateClient}
        onQuickAddHistoryNote={handleAddBitacoraNote}
        isSubmitting={isSubmittingDrawer}
      />

      {/* Modal Confirmar Eliminación */}
      <ConfirmDeleteModal
        item={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />

      {/* Modal Código.gs v2 */}
      <AppsScriptUpgradeModal
        isOpen={isScriptModalOpen}
        onClose={() => setIsScriptModalOpen(false)}
        backendVersion={backendVersion}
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
