import { useWarehouseStore } from '@/store/warehouseStore';
import { useIsAdmin } from '@/store/authStore';
import { EW } from '@/lib/editorialWarehouse';
import { cn } from '@/lib/utils';

const hints: Record<string, string> = {
  select: 'Клик на товар — QR; на стеллаж — параметры и тип нагрузки',
  shelf: 'Клик по полу — новый стеллаж (балка 3500 мм, до 4 палет)',
  zone:
    'Тип зоны — полоска кнопок. Два клика по полу — прямоугольник. Маршрут идёт по зонам и в обход стеллажей; без зон — только обход стеллажей',
  pallet: 'Клик по ярусу — палета в ряд (ячейки 775×1200 мм по сетке 3100 мм)',
  item:
    'Клик по палете — товар с габаритами из пресета в панели (мм, шаблон со стеллажа, N коробок на слой; до 15 слоёв)',
  delete: 'Клик по палете, товару или зоне на полу — удалить',
  deleteEmployee: 'Клик по палете, товару или зоне — удалить (стеллаж удаляет только администратор)',
};

export const HelpOverlay = () => {
  const tool = useWarehouseStore((s) => s.selectedTool);
  const cameraViewMode = useWarehouseStore((s) => s.cameraViewMode);
  const isAdmin = useIsAdmin();

  const text =
    tool === 'delete' && !isAdmin
      ? hints.deleteEmployee
      : hints[tool] ?? hints.select;

  const camHint =
    cameraViewMode === 'overview'
      ? 'Камера: обзор — перетаскивание сдвигает вид (как по X/Y экрана), колесо — зум; «Обход» — вращение сцены.'
      : 'Камера: обход — ЛКМ вращение, колесо зум; «Обзор» — сдвиг и зум без поворота.';

  return (
    <div className={cn(EW.help, 'hidden sm:block')}>
      <p className={EW.helpText}>{text}</p>
      <p className="mt-1 font-['General_Sans'] text-[10px] font-light leading-snug text-[#66473B]">{camHint}</p>
    </div>
  );
};
