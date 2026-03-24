import { create } from 'zustand';

export interface WarehouseItem {
  id: string;
  name: string;
  color: string;
  shelfId: string;
  shelfLevel: number;
  position: number;
}

export interface Shelf {
  id: string;
  name: string;
  position: [number, number, number];
  rotation: number;
  levels: number;
  width: number;
}

type Tool = 'select' | 'shelf' | 'item' | 'delete';

interface WarehouseState {
  shelves: Shelf[];
  items: WarehouseItem[];
  selectedTool: Tool;
  selectedShelfId: string | null;
  selectedItemId: string | null;
  addShelf: (position: [number, number, number]) => void;
  removeShelf: (id: string) => void;
  addItem: (shelfId: string, level: number, name: string, color: string) => void;
  removeItem: (id: string) => void;
  setTool: (tool: Tool) => void;
  selectShelf: (id: string | null) => void;
  selectItem: (id: string | null) => void;
  rotateShelf: (id: string) => void;
}

let nextId = 1;
const genId = () => `obj_${nextId++}`;

const ITEM_COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899'];

export const useWarehouseStore = create<WarehouseState>((set) => ({
  shelves: [],
  items: [],
  selectedTool: 'shelf',
  selectedShelfId: null,
  selectedItemId: null,

  addShelf: (position) =>
    set((state) => ({
      shelves: [
        ...state.shelves,
        {
          id: genId(),
          name: `Стеллаж ${state.shelves.length + 1}`,
          position,
          rotation: 0,
          levels: 3,
          width: 2,
        },
      ],
    })),

  removeShelf: (id) =>
    set((state) => ({
      shelves: state.shelves.filter((s) => s.id !== id),
      items: state.items.filter((i) => i.shelfId !== id),
      selectedShelfId: state.selectedShelfId === id ? null : state.selectedShelfId,
    })),

  addItem: (shelfId, level, name, color) =>
    set((state) => {
      const itemsOnLevel = state.items.filter(
        (i) => i.shelfId === shelfId && i.shelfLevel === level
      );
      return {
        items: [
          ...state.items,
          {
            id: genId(),
            name,
            color: color || ITEM_COLORS[state.items.length % ITEM_COLORS.length],
            shelfId,
            shelfLevel: level,
            position: itemsOnLevel.length,
          },
        ],
      };
    }),

  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((i) => i.id !== id),
    })),

  setTool: (tool) => set({ selectedTool: tool, selectedShelfId: null, selectedItemId: null }),
  selectShelf: (id) => set({ selectedShelfId: id, selectedItemId: null }),
  selectItem: (id) => set({ selectedItemId: id }),
  rotateShelf: (id) =>
    set((state) => ({
      shelves: state.shelves.map((s) =>
        s.id === id ? { ...s, rotation: s.rotation + Math.PI / 2 } : s
      ),
    })),
}));
