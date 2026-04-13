import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WarehouseScene } from '@/components/warehouse/WarehouseScene';
import { Toolbar } from '@/components/warehouse/Toolbar';
import { WarehouseViewModeFloat } from '@/components/warehouse/WarehouseViewModeFloat';
import { InfoPanel } from '@/components/warehouse/InfoPanel';
import { HelpOverlay } from '@/components/warehouse/HelpOverlay';
import { QRActionModal } from '@/components/warehouse/QRActionModal';
import { AddItemQrDialog } from '@/components/warehouse/AddItemQrDialog';
import { useAuthStore } from '@/store/authStore';
import { useWarehouseStore } from '@/store/warehouseStore';
import { useWarehouseSync } from '@/hooks/useWarehouseSync';
import { usePaperclipVirtualCompanySync } from '@/hooks/usePaperclipVirtualCompanySync';
import { useGeolocation } from '@/hooks/useGeolocation';
import {
  Warehouse,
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
  Building2,
  Play,
  Pause,
} from 'lucide-react';
import { AiChatModal } from '@/components/ai/AiChatModal';
import { ScanQrModal } from '@/components/warehouse/ScanQrModal';
import { VirtualCompanyPanel } from '@/components/warehouse/VirtualCompanyPanel';
import { WorkerInfoPanel } from '@/components/warehouse/WorkerInfoPanel';
import { useVirtualCompanyStore } from '@/store/virtualCompanyStore';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DirectorPanel } from '@/components/warehouse/DirectorPanel';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';
import { EW, ewBarBtn } from '@/lib/editorialWarehouse';
import { cn } from '@/lib/utils';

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
  const [directorPanelOpen, setDirectorPanelOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(false);
  const simulationRunning = useVirtualCompanyStore((s) => s.simulationRunning);
  const startSimulation = useVirtualCompanyStore((s) => s.startSimulation);
  const stopSimulation = useVirtualCompanyStore((s) => s.stopSimulation);

  useWarehouseSync(token);
  usePaperclipVirtualCompanySync(token);
  useGeolocation();

  const handleLogout = () => {
    resetWarehouse();
    logout();
    navigate('/login', { replace: true });
  };

  const isDirector = user?.role === 'director';

  return (
    <div className={EW.shell}>
      <div className="pointer-events-none fixed inset-0 z-[1]">
        <NoiseOverlay />
      </div>

      {/* Header: бренд слева, кнопки справа; тулбар инструментов смещён ниже (Toolbar) */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-30 px-3 pt-3 sm:px-4 sm:pt-4">
        <div className="pointer-events-auto flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-auto sm:justify-start">
            <div className={cn(EW.brandBar, 'min-w-0 shrink-0')}>
              <Warehouse className={EW.iconBrand} />
              <h1 className={EW.brandTitle}>Умный склад</h1>
            </div>
            {user && (
              <div className="shrink-0 sm:hidden">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className={EW.menuTrigger} aria-label="Меню">
                      <Menu className="h-5 w-5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className={EW.dropdown}>
                  <DropdownMenuLabel className={EW.dropdownLabel}>
                    {isDirector ? (
                      <Shield className="h-3 w-3 text-[#DC9F85]" />
                    ) : (
                      <User className="h-3 w-3 text-[#B6A596]" />
                    )}
                    {user.login} ({isDirector ? 'директор' : 'сотрудник'})
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-[#35211A]" />
                  <DropdownMenuItem
                    onClick={() => setMobileInfoPanelOpen(true)}
                    className={EW.dropdownItem}
                  >
                    <LayoutList className="mr-2 h-4 w-4" />
                    Панель склада
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setUserLocationPickMode(true)}
                    className={EW.dropdownItem}
                  >
                    <MapPin className="mr-2 h-4 w-4" />
                    Где я (клик по полу)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setScanOpen(true)} className={EW.dropdownItem}>
                    <ScanLine className="mr-2 h-4 w-4" />
                    Сканировать QR
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => navigate('/account')}
                    className={EW.dropdownItem}
                  >
                    <User className="mr-2 h-4 w-4" />
                    Личный кабинет
                  </DropdownMenuItem>
                  {isDirector && (
                    <>
                      <DropdownMenuItem
                        onClick={() => navigate('/admin')}
                        className={EW.dropdownItem}
                      >
                        <Users className="mr-2 h-4 w-4" />
                        Админ
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setDirectorPanelOpen(true)}
                        className={EW.dropdownItem}
                      >
                        <LayoutList className="mr-2 h-4 w-4" />
                        Управление компаниями
                      </DropdownMenuItem>
                    </>
                  )}
                  {(navigationUserPosition || navigationTargetPosition) && (
                    <DropdownMenuItem
                      onClick={() => clearNavigationRoute()}
                      className={EW.dropdownItem}
                    >
                      <Footprints className="mr-2 h-4 w-4" />
                      Сбросить маршрут
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => setAiOpen(true)} className={EW.dropdownItem}>
                    <Bot className="mr-2 h-4 w-4" />
                    Чат с ИИ
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setCompanyOpen(true)} className={EW.dropdownItem}>
                    <Building2 className="mr-2 h-4 w-4" />
                    Виртуальная компания
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={simulationRunning ? stopSimulation : startSimulation}
                    className={EW.dropdownItem}
                  >
                    {simulationRunning ? (
                      <Pause className="mr-2 h-4 w-4" />
                    ) : (
                      <Play className="mr-2 h-4 w-4" />
                    )}
                    {simulationRunning ? 'Пауза симуляции' : 'Запуск симуляции'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-[#35211A]" />
                  <DropdownMenuItem onClick={handleLogout} className={EW.dropdownDestructive}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Выйти
                  </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>

          {user && (
            <div className="hidden min-w-0 sm:flex sm:flex-1 sm:justify-end">
              <div className={EW.actionsBar}>
                {isDirector ? (
                  <Shield className={EW.iconRole} aria-hidden title="Директор" />
                ) : (
                  <User className={EW.iconRole} aria-hidden title="Сотрудник" />
                )}
                <span className={EW.textUser} title={user.login}>
                  {user.login}
                </span>
                <button
                  type="button"
                  className={ewBarBtn(userLocationPickMode)}
                  onClick={() => setUserLocationPickMode(!userLocationPickMode)}
                  title="Указать на полу, где вы стоите — затем отсканируйте QR товара. Повторный клик отменяет режим."
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Где я
                </button>
                <button type="button" className={ewBarBtn()} onClick={() => setScanOpen(true)}>
                  <ScanLine className="h-3.5 w-3.5" />
                  Сканировать
                </button>
                {(navigationUserPosition || navigationTargetPosition) && (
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
                <button type="button" className={ewBarBtn()} onClick={() => setAiOpen(true)}>
                  <Bot className="h-3.5 w-3.5" />
                  ИИ
                </button>
                <button type="button" className={ewBarBtn()} onClick={() => setCompanyOpen(true)}>
                  <Building2 className="h-3.5 w-3.5" />
                  Компания
                </button>
                <button
                  type="button"
                  className={ewBarBtn(simulationRunning)}
                  onClick={simulationRunning ? stopSimulation : startSimulation}
                  title={simulationRunning ? 'Остановить симуляцию' : 'Запустить симуляцию'}
                >
                  {simulationRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {simulationRunning ? 'Стоп' : 'Запуск'}
                </button>
                <button type="button" className={ewBarBtn()} onClick={() => navigate('/account')}>
                  <User className="h-3.5 w-3.5" />
                  Кабинет
                </button>
                {isDirector && (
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
                    <button
                      type="button"
                      className={ewBarBtn()}
                      onClick={() => setDirectorPanelOpen(true)}
                    >
                      <LayoutList className="h-3.5 w-3.5" />
                      Компании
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
      <WarehouseViewModeFloat />
      <InfoPanel />
      <HelpOverlay />
      <AddItemQrDialog />
      <QRActionModal />
      <AiChatModal open={aiOpen} onOpenChange={setAiOpen} />
      <ScanQrModal open={scanOpen} onOpenChange={setScanOpen} />
      <DirectorPanel open={directorPanelOpen} onOpenChange={setDirectorPanelOpen} />
      <VirtualCompanyPanel open={companyOpen} onOpenChange={setCompanyOpen} />
      <WorkerInfoPanel />

      {user && userLocationPickMode && (
        <div className={EW.hint}>
          <Footprints className="mr-1.5 inline h-4 w-4 align-text-bottom text-[#DC9F85]" aria-hidden />
          Нажмите на <strong className={EW.hintAccent}>пол склада</strong>, где вы находитесь
        </div>
      )}

      {user && selectedTool === 'zone' && !userLocationPickMode && (
        <div className={EW.hint}>
          {zoneDrawFirstCorner ? (
            <>
              <span className={EW.hintAccent}>Второй клик</span> — противоположный угол прямоугольника зоны
            </>
          ) : (
            <>
              Выберите тип зоны на панели инструментов, затем{' '}
              <strong className={EW.hintAccent}>два клика по полу</strong> — границы зоны
            </>
          )}
        </div>
      )}

      <div className="absolute inset-0 z-0">
        <WarehouseScene />
      </div>
    </div>
  );
};

export default Index;
