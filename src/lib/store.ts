import { atom, map } from 'nanostores';

export type RedactionRect = {
  id: string;
  x: number;      // Unscaled PDF X coordinate (scale = 1.0)
  y: number;      // Unscaled PDF Y coordinate (scale = 1.0)
  width: number;  // Unscaled width
  height: number; // Unscaled height
  pageIndex: number;
};

export type AppState = 'idle' | 'loaded' | 'editing' | 'exporting';
export type ToolMode = 'draw' | 'select';

export const $appState = atom<AppState>('idle');
export const $file = atom<File | null>(null);
export const $fileType = atom<'pdf' | 'image' | null>(null);
export const $pdfBytes = atom<ArrayBuffer | null>(null);
export const $currentPage = atom<number>(1);
export const $totalPages = atom<number>(0);
export const $redactions = map<Record<number, RedactionRect[]>>({});
export const $selectedRectId = atom<string | null>(null);
export const $activeTool = atom<ToolMode>('draw');
export const $isExporting = atom<boolean>(false);
export const $zoomLevel = atom<number>(1.0);
export const $undoStack = atom<Record<number, RedactionRect[]>[]>([]);
export const $redoStack = atom<Record<number, RedactionRect[]>[]>([]);

export function pushUndoState() {
  const current = $redactions.get();
  const stack = $undoStack.get();
  
  const snapshot: Record<number, RedactionRect[]> = {};
  for (const [key, val] of Object.entries(current)) {
    if (val && Array.isArray(val)) {
      snapshot[Number(key)] = val.map(r => ({ ...r }));
    }
  }
  
  $undoStack.set([...stack, snapshot]);
  $redoStack.set([]);
}

export function undo() {
  const stack = $undoStack.get();
  if (stack.length === 0) return;
  
  const current = $redactions.get();
  const redoStack = $redoStack.get();
  
  const currentSnapshot: Record<number, RedactionRect[]> = {};
  for (const [key, val] of Object.entries(current)) {
    if (val && Array.isArray(val)) {
      currentSnapshot[Number(key)] = val.map(r => ({ ...r }));
    }
  }
  $redoStack.set([...redoStack, currentSnapshot]);
  
  const prevState = stack[stack.length - 1];
  $undoStack.set(stack.slice(0, -1));
  $redactions.set(prevState);
  $selectedRectId.set(null);
}

export function redo() {
  const stack = $redoStack.get();
  if (stack.length === 0) return;
  
  const current = $redactions.get();
  const undoStack = $undoStack.get();
  
  const currentSnapshot: Record<number, RedactionRect[]> = {};
  for (const [key, val] of Object.entries(current)) {
    if (val && Array.isArray(val)) {
      currentSnapshot[Number(key)] = val.map(r => ({ ...r }));
    }
  }
  $undoStack.set([...undoStack, currentSnapshot]);
  
  const nextState = stack[stack.length - 1];
  $redoStack.set(stack.slice(0, -1));
  $redactions.set(nextState);
  $selectedRectId.set(null);
}

export function addRedaction(page: number, rect: Omit<RedactionRect, 'pageIndex'>) {
  pushUndoState();
  const current = $redactions.get();
  const pageRedactions = current[page] || [];
  $redactions.setKey(page, [...pageRedactions, { ...rect, pageIndex: page }]);
}

export function removeRedaction(page: number, id: string) {
  pushUndoState();
  const current = $redactions.get();
  const pageRedactions = current[page] || [];
  $redactions.setKey(page, pageRedactions.filter(r => r.id !== id));
  if ($selectedRectId.get() === id) {
    $selectedRectId.set(null);
  }
}

export function clearRedactions(page?: number) {
  pushUndoState();
  if (page !== undefined) {
    $redactions.setKey(page, []);
  } else {
    $redactions.set({});
  }
  $selectedRectId.set(null);
}
