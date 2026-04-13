import { cn } from '@/lib/utils';

/** Склад /app в стиле приветственной страницы (matte editorial) */
export const EW = {
  shell: 'relative h-screen w-screen overflow-hidden bg-[#181818]',
  brandBar:
    'flex items-center gap-2 rounded-[4px] border border-[#66473B] bg-[#181818]/95 backdrop-blur-md px-3 py-2',
  brandTitle:
    "font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.14em] text-[#EBDCC4] sm:text-xs",
  actionsBar:
    'hidden min-w-0 max-w-full flex-wrap items-center justify-end gap-1 rounded-[4px] border border-[#66473B] bg-[#181818]/95 backdrop-blur-md px-1.5 py-1 sm:flex',
  iconBrand: 'h-5 w-5 text-[#DC9F85]',
  iconRole: 'h-4 w-4 shrink-0 text-[#B6A596]',
  textUser: "max-w-[8rem] truncate font-['General_Sans'] text-[11px] text-[#EBDCC4]",
  btn: "inline-flex h-8 items-center gap-1 rounded-[4px] border border-transparent px-2 font-['General_Sans'] text-[11px] font-medium text-[#B6A596] transition-colors hover:bg-[#35211A] hover:text-[#EBDCC4]",
  btnActive: 'bg-[#35211A] text-[#EBDCC4]',
  btnMuted: 'text-[#66473B] hover:bg-[#35211A] hover:text-[#B6A596]',
  menuTrigger:
    'inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#66473B] bg-[#181818]/95 text-[#EBDCC4] backdrop-blur-md hover:bg-[#35211A]',
  dropdown:
    "w-56 border border-[#66473B] bg-[#181818] font-['General_Sans'] text-[11px] text-[#EBDCC4]",
  dropdownLabel: "flex items-center gap-2 font-['General_Sans'] text-[11px] text-[#B6A596]",
  dropdownItem: "font-['General_Sans'] text-[11px] text-[#EBDCC4] focus:bg-[#35211A] focus:text-[#EBDCC4]",
  dropdownDestructive:
    "font-['General_Sans'] text-[11px] text-[#DC9F85] focus:bg-[#35211A] focus:text-[#EBDCC4]",
  hint: "pointer-events-none fixed bottom-24 left-1/2 z-[15] max-w-[min(92vw,28rem)] -translate-x-1/2 rounded-[4px] border border-[#66473B] bg-[#181818]/95 px-4 py-2 text-center font-['General_Sans'] text-[11px] text-[#B6A596] backdrop-blur-md sm:bottom-28",
  hintAccent: 'font-semibold text-[#DC9F85]',
  panel:
    'rounded-[4px] border border-[#66473B] bg-[#181818]/95 backdrop-blur-md shadow-none',
  toolbarWrap:
    'rounded-[4px] border border-[#66473B] bg-[#181818]/95 backdrop-blur-md shadow-none',
  toolInactive: "text-[#B6A596] hover:bg-[#35211A] hover:text-[#EBDCC4]",
  toolActive: 'bg-[#DC9F85] text-[#181818]',
  help: "pointer-events-none absolute bottom-4 left-1/2 z-[12] max-w-xl -translate-x-1/2 rounded-[4px] border border-[#66473B] bg-[#181818]/90 px-4 py-2 backdrop-blur-sm",
  helpText: "text-center font-['General_Sans'] text-[11px] text-[#B6A596]",
} as const;

/** Те же токены, что Home.tsx (BG / ACCENT / BORDER / DIVIDER) — для Canvas и мешей */
export const EW_SCENE = {
  canvasBg: '#181818',
  /** Сине-серая плитка пола */
  floor: '#252b3d',
  gridCell: '#2c3648',
  gridSection: '#3d4d6e',
  hemisphereSky: '#c9b8ad',
  hemisphereGround: '#1a1f28',
  lightKey: '#fff5f0',
  lightFill: '#DC9F85',
  lightRim: '#B6A596',
  routeLine: '#DC9F85',
  routeWarn: '#eab308',
  /** Ноги вирт. сотрудников — не холодный синий, а DIVIDER-подобный */
  workerLeg: '#35211A',
} as const;

export function ewBarBtn(active?: boolean, muted?: boolean) {
  return cn(EW.btn, active && EW.btnActive, muted && EW.btnMuted);
}
