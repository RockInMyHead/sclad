import { Maximize2, Move3d } from 'lucide-react';
import { useWarehouseStore, type CameraViewMode } from '@/store/warehouseStore';
import { cn } from '@/lib/utils';

/**
 * Всегда видимый переключатель режима камеры (обзор / обход).
 * Центральный тулбар легко не заметить — эта панель закреплена у края экрана.
 */
export function WarehouseViewModeFloat() {
  const cameraViewMode = useWarehouseStore((s) => s.cameraViewMode);
  const setCameraViewMode = useWarehouseStore((s) => s.setCameraViewMode);

  const chip = (mode: CameraViewMode, Icon: typeof Maximize2, label: string, hint: string) => {
    const on = cameraViewMode === mode;
    return (
      <button
        type="button"
        onClick={() => setCameraViewMode(mode)}
        title={hint}
        aria-pressed={on}
        className={cn(
          'flex min-w-[4.5rem] flex-col items-center gap-0.5 rounded-[4px] px-2 py-2 transition-colors',
          "font-['General_Sans'] text-[10px] font-semibold leading-tight",
          on
            ? 'bg-[#DC9F85] text-[#181818]'
            : 'bg-[#35211A] text-[#B6A596] hover:bg-[#66473B] hover:text-[#EBDCC4]',
        )}
      >
        <Icon className="h-5 w-5 shrink-0" aria-hidden />
        {label}
      </button>
    );
  };

  return (
    <div
      className="pointer-events-auto fixed left-2 top-[4.5rem] z-[40] flex flex-col gap-1.5 rounded-[4px] border border-[#66473B] bg-[#181818]/95 p-2 shadow-lg backdrop-blur-md sm:left-4 sm:top-[5.5rem]"
      role="group"
      aria-label="Режим просмотра склада в 3D"
    >
      <span className="px-0.5 font-['Clash_Grotesk'] text-[9px] font-bold uppercase tracking-[0.2em] text-[#66473B]">
        Вид 3D
      </span>
      <div className="flex gap-1">
        {chip(
          'overview',
          Maximize2,
          'Обзор',
          'Сдвиг мышью по экрану и зум; без вращения сцены',
        )}
        {chip('free', Move3d, 'Обход', 'Вращение и зум мышью')}
      </div>
    </div>
  );
}
