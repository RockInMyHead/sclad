import { useEffect, useState, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { WarehouseScene } from '@/components/warehouse/WarehouseScene';
import { Toolbar } from '@/components/warehouse/Toolbar';
import { InfoPanel } from '@/components/warehouse/InfoPanel';
import { HelpOverlay } from '@/components/warehouse/HelpOverlay';
import { canUser, companyHasFeature, useAuthStore } from '@/store/authStore';
import { useWarehouseStore } from '@/store/warehouseStore';
import { useWarehouseSync } from '@/hooks/useWarehouseSync';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useEmployeeActionLogger } from '@/hooks/useEmployeeActionLogger';
import {
  LogOut,
  Shield,
  User,
  Bot,
  ScanLine,
  Menu,
  LayoutList,
  MapPin,
  Footprints,
  Users,
  PackageSearch,
  ShieldAlert,
  Printer,
  ClipboardPenLine,
  ListTodo,
  Download,
} from 'lucide-react';

const AiChatModal = lazy(() => import('@/components/ai/AiChatModal').then(m => ({ default: m.AiChatModal })));
const WarehouseAssessmentModal = lazy(() => import('@/components/ai/WarehouseAssessmentModal').then(m => ({ default: m.WarehouseAssessmentModal })));
const ScanQrModal = lazy(() => import('@/components/warehouse/ScanQrModal').then(m => ({ default: m.ScanQrModal })));
const WorkerInfoPanel = lazy(() => import('@/components/warehouse/WorkerInfoPanel').then(m => ({ default: m.WorkerInfoPanel })));
const PrinterConnectModal = lazy(() => import('@/components/warehouse/PrinterConnectModal').then(m => ({ default: m.PrinterConnectModal })));
const QRActionModal = lazy(() => import('@/components/warehouse/QRActionModal').then(m => ({ default: m.QRActionModal })));
const AddItemQrDialog = lazy(() => import('@/components/warehouse/AddItemQrDialog').then(m => ({ default: m.AddItemQrDialog })));
import { ItemSearch } from '@/components/warehouse/ItemSearch';
import DownloadModal from '@/components/DownloadModal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';
import { EW, ewBarBtn } from '@/lib/editorialWarehouse';

const Index = () => {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetWarehouse = useWarehouseStore((s) => s.resetWarehouse);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const setTool = useWarehouseStore((s) => s.setTool);
  const setMobileInfoPanelOpen = useWarehouseStore((s) => s.setMobileInfoPanelOpen);
  const userLocationPickMode = useWarehouseStore((s) => s.userLocationPickMode);
  const setUserLocationPickMode = useWarehouseStore((s) => s.setUserLocationPickMode);
  const navigationUserPosition = useWarehouseStore((s) => s.navigationUserPosition);
  const navigationTargetPosition = useWarehouseStore((s) => s.navigationTargetPosition);
  const clearNavigationRoute = useWarehouseStore((s) => s.clearNavigationRoute);
  const zoneDrawFirstCorner = useWarehouseStore((s) => s.zoneDrawFirstCorner);
  const items = useWarehouseStore((s) => s.items);
  const boxes = useWarehouseStore((s) => s.boxes);
  const selectedItemId = useWarehouseStore((s) => s.selectedItemId);
  const highlightedItemId = useWarehouseStore((s) => s.highlightedItemId);
  const highlightedObjectType = useWarehouseStore((s) => s.highlightedObjectType);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const [aiOpen, setAiOpen] = useState(false);
  const [assessmentOpen, setAssessmentOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);

  const isDesktop = typeof window !== 'undefined' && (
    window.location.hostname === '127.0.0.1'
    || window.location.hostname === 'localhost'
    || navigator.userAgent.includes('Electron')
  );

  useWarehouseSync(token);
  useGeolocation();
  useEmployeeActionLogger();

  const handleLogout = () => {
    resetWarehouse();
    logout();
    navigate('/login', { replace: true });
  };

  const isDirector = user?.role === 'director';
  const isAdmin = user?.role === 'admin';
  const showAdmin = isAdmin;
  const canManageEmployees = canUser(user, 'manage_employees');
  const featureScanner = companyHasFeature(user, 'scanner');
  const featureNavigation = companyHasFeature(user, 'navigation');
  const featureAiChat = companyHasFeature(user, 'aiChat');
  const featureAiAssessment = companyHasFeature(user, 'aiAssessment');
  const highlightedObject = highlightedItemId
    ? highlightedObjectType === 'box'
      ? boxes.find((box) => box.id === highlightedItemId)
      : items.find((item) => item.id === highlightedItemId)
    : null;

  return (
    <div className={EW.shell}>
      <div className="pointer-events-none fixed inset-0 z-[1]">
        <NoiseOverlay />
      </div>

      <div className="pointer-events-none absolute left-0 right-0 top-0 z-30 px-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] sm:px-4 sm:pt-4">
        <div className="pointer-events-auto flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-auto sm:justify-start">
            {user && (
              <div className="flex w-full min-w-0 items-center gap-2 sm:hidden">
                <div className="shrink-0">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className={EW.menuTrigger} aria-label="Меню">
                        <Menu className="h-5 w-5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className={EW.dropdown}>
                  <DropdownMenuLabel className={EW.dropdownLabel}>
                    {isAdmin ? (
                      <Shield className="h-3 w-3 text-amber-500" />
                    ) : isDirector ? (
                      <Shield className="h-3 w-3 text-sky-700" />
                    ) : (
                      <User className="h-3 w-3 text-slate-500" />
                    )}
                    {user.login} ({isAdmin ? 'администратор' : isDirector ? 'директор' : 'сотрудник'})
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-slate-200" />
                  <DropdownMenuItem
                    onClick={() => setMobileInfoPanelOpen(true)}
                    className={EW.dropdownItem}
                  >
                    <LayoutList className="mr-2 h-4 w-4" />
                    Панель склада
                  </DropdownMenuItem>
                  {featureNavigation && (
                    <DropdownMenuItem
                      onClick={() => setUserLocationPickMode(true)}
                      className={EW.dropdownItem}
                    >
                      <MapPin className="mr-2 h-4 w-4" />
                      Где я (клик по полу)
                    </DropdownMenuItem>
                  )}
                  {featureScanner && (
                    <DropdownMenuItem onClick={() => setScanOpen(true)} className={EW.dropdownItem}>
                      <ScanLine className="mr-2 h-4 w-4" />
                      Сканировать QR
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => navigate('/actions')} className={EW.dropdownItem}>
                    <ListTodo className="mr-2 h-4 w-4" />
                    Действия
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setPrinterOpen(true)} className={EW.dropdownItem}>
                    <Printer className="mr-2 h-4 w-4" />
                    Подключить принтер
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/constructor')} className={EW.dropdownItem}>
                    <ClipboardPenLine className="mr-2 h-4 w-4" />
                    Конструктор
                  </DropdownMenuItem>
                  {!isDesktop && (
                    <DropdownMenuItem onClick={() => setDownloadOpen(true)} className={EW.dropdownItem}>
                      <Download className="mr-2 h-4 w-4" />
                      Скачать десктоп
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => navigate('/account')}
                    className={EW.dropdownItem}
                  >
                    <User className="mr-2 h-4 w-4" />
                    Личный кабинет
                  </DropdownMenuItem>
                  {canManageEmployees && (
                    <DropdownMenuItem
                      onClick={() => navigate('/employees')}
                      className={EW.dropdownItem}
                    >
                      <Users className="mr-2 h-4 w-4" />
                      Сотрудники
                    </DropdownMenuItem>
                  )}
                  {showAdmin && (
                    <>
                      <DropdownMenuItem
                        onClick={() => navigate('/admin')}
                        className={EW.dropdownItem}
                      >
                        <Users className="mr-2 h-4 w-4" />
                        Админ
                      </DropdownMenuItem>
                    </>
                  )}
                  {featureNavigation && (navigationUserPosition || navigationTargetPosition) && (
                    <DropdownMenuItem
                      onClick={() => clearNavigationRoute()}
                      className={EW.dropdownItem}
                    >
                      <Footprints className="mr-2 h-4 w-4" />
                      Сбросить маршрут
                    </DropdownMenuItem>
                  )}
                  {featureAiChat && (
                    <DropdownMenuItem onClick={() => setAiOpen(true)} className={EW.dropdownItem}>
                      <Bot className="mr-2 h-4 w-4" />
                      Чат с ИИ
                    </DropdownMenuItem>
                  )}
                  {featureAiAssessment && (
                    <DropdownMenuItem onClick={() => setAssessmentOpen(true)} className={EW.dropdownItem}>
                      <ShieldAlert className="mr-2 h-4 w-4" />
                      Оценка склада
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="bg-slate-200" />
                  <DropdownMenuItem onClick={handleLogout} className={EW.dropdownDestructive}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Выйти
                  </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                </div>
                <div className="min-w-0 flex-1">
                  <ItemSearch />
                </div>
              </div>
            )}
          </div>          {user && (
            <div className="hidden min-w-0 items-center gap-2 sm:flex sm:flex-1 sm:justify-end">
              <div className="w-full max-w-xs shrink-0">
                <ItemSearch />
              </div>
              <div className={EW.actionsBar}>
                {featureNavigation && (
                  <button
                    type="button"
                    className={ewBarBtn(userLocationPickMode)}
                    onClick={() => setUserLocationPickMode(!userLocationPickMode)}
                    title="Указать на полу, где вы стоите — затем отсканируйте QR товара. Повторный клик отменяет режим."
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Где я
                  </button>
                )}
                {featureScanner && (
                  <button type="button" className={ewBarBtn()} onClick={() => setScanOpen(true)}>
                    <ScanLine className="h-3.5 w-3.5" />
                    Сканировать
                  </button>
                )}
                <button type="button" className={ewBarBtn()} onClick={() => navigate('/actions')}>
                  <ListTodo className="h-3.5 w-3.5" />
                  Действия
                </button>
                <button type="button" className={ewBarBtn()} onClick={() => setPrinterOpen(true)}>
                  <Printer className="h-3.5 w-3.5" />
                  Принтер
                </button>
                {!isDesktop && (
                  <button type="button" className={ewBarBtn()} onClick={() => setDownloadOpen(true)} title="Скачать десктопное приложение">
                    <Download className="h-3.5 w-3.5" />
                    Скачать
                  </button>
                )}
                <button type="button" className={ewBarBtn()} onClick={() => navigate('/constructor')}>
                  <ClipboardPenLine className="h-3.5 w-3.5" />
                  Конструктор
                </button>
                {featureNavigation && (navigationUserPosition || navigationTargetPosition) && (
                  <button
                    type="button"
                    className={ewBarBtn(false, true)}
                    onClick={() => clearNavigationRoute()}
                    title="Убрать линию маршрута и метки"
                  >
                    <Footprints className="h-3.5 w-3.5" />
                    Сброс маршрута
                  </button>
                )}
                {featureAiChat && (
                  <button type="button" className={ewBarBtn()} onClick={() => setAiOpen(true)}>
                    <Bot className="h-3.5 w-3.5" />
                    ИИ
                  </button>
                )}
                {featureAiAssessment && (
                  <button type="button" className={ewBarBtn()} onClick={() => setAssessmentOpen(true)}>
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Оценка
                  </button>
                )}
                <button type="button" className={ewBarBtn()} onClick={() => navigate('/account')}>
                  <User className="h-3.5 w-3.5" />
                  Кабинет
                </button>
                {canManageEmployees && (
                  <button
                    type="button"
                    className={ewBarBtn()}
                    onClick={() => navigate('/employees')}
                    title="Сотрудники и права доступа"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Сотрудники
                  </button>
                )}
                {showAdmin && (
                  <>
                    <button
                      type="button"
                      className={ewBarBtn()}
                      onClick={() => navigate('/admin')}
                      title="Список пользователей"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Админ
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={ewBarBtn(false, true)}
                  onClick={handleLogout}
                  title="Выйти из аккаунта"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Выход
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Toolbar />
      <InfoPanel />
      <HelpOverlay />
      <Suspense fallback={null}>
        <AddItemQrDialog />
        <QRActionModal />
        {featureAiChat && <AiChatModal open={aiOpen} onOpenChange={setAiOpen} />}
        {featureAiAssessment && <WarehouseAssessmentModal open={assessmentOpen} onOpenChange={setAssessmentOpen} />}
        {featureScanner && <ScanQrModal open={scanOpen} onOpenChange={setScanOpen} />}
        <PrinterConnectModal open={printerOpen} onOpenChange={setPrinterOpen} />
        {!isDesktop && <DownloadModal open={downloadOpen} onOpenChange={setDownloadOpen} />}
        <WorkerInfoPanel />
      </Suspense>

      {user && featureNavigation && userLocationPickMode && (
        <div className={`${EW.hint} bottom-[9.25rem] sm:bottom-28`}>
          <Footprints className="mr-1.5 inline h-4 w-4 align-text-bottom text-sky-700" aria-hidden />
          Нажмите на <strong className={EW.hintAccent}>пол склада</strong>, где вы находитесь
        </div>
      )}

      {user && selectedTool === 'zone' && !userLocationPickMode && (
        <div className={`${EW.hint} bottom-[9.25rem] sm:bottom-28`}>
          {zoneDrawFirstCorner ? (
            <>
              Потяните курсор до нужного размера и сделайте <span className={EW.hintAccent}>второй клик</span>
            </>
          ) : (
            <>
              Выберите тип зоны и кликните <strong className={EW.hintAccent}>первый угол</strong> на полу
            </>
          )}
        </div>
      )}

      {user && highlightedObject && !selectedItemId && (
        <div className="pointer-events-none fixed bottom-[9.25rem] left-1/2 z-[16] w-[min(92vw,24rem)] -translate-x-1/2 sm:bottom-28">
          <button
            type="button"
            onClick={() => selectItem(highlightedObject.id, highlightedObjectType ?? 'item')}
            className="pointer-events-auto flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/70 bg-slate-950 px-3 py-2 font-['Inter'] text-xs font-bold text-white shadow-[0_18px_40px_rgba(15,23,42,0.18)] backdrop-blur-md hover:bg-slate-800"
          >
            <PackageSearch className="h-4 w-4" />
            {highlightedObjectType === 'box' ? 'Информация о коробке' : 'Информация о товаре'}
            <span className="max-w-28 truncate font-mono text-white/70">{highlightedObject.name}</span>
          </button>
        </div>
      )}

      <div className="absolute inset-0 z-0">
        <WarehouseScene />
      </div>
    </div>
  );
};

export default Index;
