import { useWarehouseStore } from '@/store/warehouseStore';
import { useCanEditWarehouse } from '@/store/authStore';
import { EW } from '@/lib/editorialWarehouse';
import { cn } from '@/lib/utils';

const hints: Record<string, string> = {
  select: 'Клик на товар — QR; на стеллаж — параметры и тип нагрузки',
  shelf: 'Клик по полу — новый стеллаж (балка 3500 мм, до 4 палет)',
  zone:
    'Зоны: выберите тип, кликните первый угол, наведите на второй угол и кликните ещё раз. Цветная область сразу показывает будущую зону.',
  pallet: 'Клик по ярусу — палета в ряд (ячейки 775×1200 мм по сетке 3100 мм)',
  item:
    'Клик по палете — товар с габаритами из пресета в панели (мм, шаблон со стеллажа, N коробок на слой; до 15 слоёв)',
  coil:
    'Клик по зоне хранения — бублик из накатанного металла. Новые бублики рядом автоматически укладываются в промежутки между нижним рядом.',
  delete: 'Клик по палете, товару или зоне на полу — удалить',
  deleteEmployee: 'Клик по палете, товару или зоне — удалить (стеллаж удаляет только администратор)',
};

export const HelpOverlay = () => {
  const tool = useWarehouseStore((s) => s.selectedTool);
  const cameraViewMode = useWarehouseStore((s) => s.cameraViewMode);
  const canEditWarehouse = useCanEditWarehouse();

  const text =
    tool === 'delete' && !canEditWarehouse
      ? hints.deleteEmployee
      : hints[tool] ?? hints.select;

  const camHint =
    cameraViewMode === 'overview'
      ? 'Камера: обзор — перетаскивание сдвигает вид (как по X/Y экрана), колесо — зум; «Обход» — вращение сцены.'
      : 'Камера: обход — ЛКМ вращение, колесо зум; «Обзор» — сдвиг и зум без поворота.';

  return (
    <div className={cn(EW.help, 'hidden sm:block')}>
      <p className={EW.helpText}>{text}</p>
      <p className="mt-1 text-[10px] font-light leading-snug text-slate-400">{camHint}</p>
    </div>
  );
};
