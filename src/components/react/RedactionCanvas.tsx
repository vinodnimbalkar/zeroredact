import React, { useEffect, useRef, useCallback } from 'react';
import { useStore } from '@nanostores/react';
import {
  $activeTool,
  $redactions,
  $selectedRectId,
  $currentPage,
  $zoomLevel,
  $undoStack,
  $redoStack,
  pushUndoState,
  undo,
  redo,
  removeRedaction,
  type RedactionRect
} from '../../lib/store';

interface RedactionCanvasProps {
  width: number;
  height: number;
}

type HandleType = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface HandleInfo {
  type: HandleType;
  x: number;
  y: number;
}

const HANDLE_SIZE = 8;
const HANDLE_HIT_RADIUS = 10;
const MIN_RECT_SIZE = 6;

function cloneRedactionsSnapshot(source: Record<number, RedactionRect[]>): Record<number, RedactionRect[]> {
  const snapshot: Record<number, RedactionRect[]> = {};
  for (const [key, val] of Object.entries(source)) {
    if (val && Array.isArray(val)) {
      snapshot[Number(key)] = val.map(r => ({ ...r }));
    }
  }
  return snapshot;
}

export default function RedactionCanvas({ width, height }: RedactionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const activeTool = useStore($activeTool);
  const currentPage = useStore($currentPage);
  const zoomLevel = useStore($zoomLevel);
  const redactions = useStore($redactions);
  const selectedRectId = useStore($selectedRectId);

  const isInteractingRef = useRef(false);
  const interactionTypeRef = useRef<'none' | 'drawing' | 'moving' | 'resizing'>('none');
  const activeHandleRef = useRef<HandleType | null>(null);
  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const initialRectRef = useRef<RedactionRect | null>(null);
  const drawingRectRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);

  const pageRedactions = redactions[currentPage] || [];

  const getScreenRect = useCallback((r: RedactionRect) => {
    return {
      x: r.x * zoomLevel,
      y: r.y * zoomLevel,
      width: r.width * zoomLevel,
      height: r.height * zoomLevel,
    };
  }, [zoomLevel]);

  const getHandles = useCallback((screenRect: { x: number; y: number; width: number; height: number }): HandleInfo[] => {
    const { x, y, width: w, height: h } = screenRect;
    return [
      { type: 'nw', x, y },
      { type: 'n', x: x + w / 2, y },
      { type: 'ne', x: x + w, y },
      { type: 'e', x: x + w, y: y + h / 2 },
      { type: 'se', x: x + w, y: y + h },
      { type: 's', x: x + w / 2, y: y + h },
      { type: 'sw', x, y: y + h },
      { type: 'w', x, y: y + h / 2 },
    ];
  }, []);

  const getHandleAtPoint = useCallback((px: number, py: number, selectedRect: RedactionRect): HandleType | null => {
    const screenRect = getScreenRect(selectedRect);
    const handles = getHandles(screenRect);
    for (const h of handles) {
      const dist = Math.hypot(px - h.x, py - h.y);
      if (dist <= HANDLE_HIT_RADIUS) {
        return h.type;
      }
    }
    return null;
  }, [getScreenRect, getHandles]);

  const getRectAtPoint = useCallback((px: number, py: number): RedactionRect | null => {
    for (let i = pageRedactions.length - 1; i >= 0; i--) {
      const r = pageRedactions[i];
      const s = getScreenRect(r);
      if (px >= s.x && px <= s.x + s.width && py >= s.y && py <= s.y + s.height) {
        return r;
      }
    }
    return null;
  }, [pageRedactions, getScreenRect]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    pageRedactions.forEach((r) => {
      const s = getScreenRect(r);
      const isSelected = r.id === selectedRectId;

      ctx.fillStyle = isSelected ? 'rgba(10, 10, 18, 0.92)' : 'rgba(0, 0, 0, 0.88)';
      ctx.fillRect(s.x, s.y, s.width, s.height);

      if (isSelected) {
        ctx.strokeStyle = '#7c5cff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(s.x, s.y, s.width, s.height);

        const handles = getHandles(s);
        handles.forEach((h) => {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#7c5cff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(h.x - HANDLE_SIZE / 2, h.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE, 2);
          } else {
            ctx.rect(h.x - HANDLE_SIZE / 2, h.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
          }
          ctx.fill();
          ctx.stroke();
        });
      } else {
        ctx.strokeStyle = '#ff4757';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(s.x, s.y, s.width, s.height);
      }

      if (s.width >= 70 && s.height >= 24) {
        ctx.save();
        ctx.fillStyle = isSelected ? 'rgba(124, 92, 255, 0.7)' : 'rgba(255, 71, 87, 0.6)';
        ctx.font = '600 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('REDACTED', s.x + s.width / 2, s.y + s.height / 2);
        ctx.restore();
      }
    });

    if (drawingRectRef.current) {
      const d = drawingRectRef.current;
      ctx.fillStyle = 'rgba(124, 92, 255, 0.25)';
      ctx.fillRect(d.x, d.y, d.width, d.height);

      ctx.strokeStyle = '#00d4ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(d.x, d.y, d.width, d.height);
      ctx.setLineDash([]);
    }
  }, [width, height, pageRedactions, selectedRectId, getScreenRect, getHandles]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    drawCanvas();
  }, [width, height, drawCanvas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.style.cursor = activeTool === 'draw' ? 'crosshair' : 'default';
  }, [activeTool]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedRectId) {
          e.preventDefault();
          removeRedaction(currentPage, selectedRectId);
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }

      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        redo();
      }

      if (e.key.toLowerCase() === 'd') {
        $activeTool.set('draw');
      } else if (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'v') {
        $activeTool.set('select');
      } else if (e.key === 'Escape') {
        $selectedRectId.set(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedRectId, currentPage]);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = rect.width > 0 ? width / rect.width : 1;
    const scaleY = rect.height > 0 ? height / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const updateCursor = (px: number, py: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (activeTool === 'draw') {
      canvas.style.cursor = 'crosshair';
      return;
    }

    if (selectedRectId) {
      const selectedRect = pageRedactions.find(r => r.id === selectedRectId);
      if (selectedRect) {
        const handle = getHandleAtPoint(px, py, selectedRect);
        if (handle) {
          const cursorMap: Record<HandleType, string> = {
            nw: 'nwse-resize',
            se: 'nwse-resize',
            ne: 'nesw-resize',
            sw: 'nesw-resize',
            n: 'ns-resize',
            s: 'ns-resize',
            e: 'ew-resize',
            w: 'ew-resize',
          };
          canvas.style.cursor = cursorMap[handle];
          return;
        }
      }
    }

    const hitRect = getRectAtPoint(px, py);
    canvas.style.cursor = hitRect ? 'move' : 'default';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const coords = getCanvasCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    isInteractingRef.current = true;
    startPosRef.current = coords;

    if (activeTool === 'draw') {
      interactionTypeRef.current = 'drawing';
      drawingRectRef.current = {
        x: coords.x,
        y: coords.y,
        width: 0,
        height: 0,
      };
      drawCanvas();
      return;
    }

    if (selectedRectId) {
      const selected = pageRedactions.find(r => r.id === selectedRectId);
      if (selected) {
        const handle = getHandleAtPoint(coords.x, coords.y, selected);
        if (handle) {
          interactionTypeRef.current = 'resizing';
          activeHandleRef.current = handle;
          initialRectRef.current = { ...selected };
          return;
        }
      }
    }

    const hit = getRectAtPoint(coords.x, coords.y);
    if (hit) {
      $selectedRectId.set(hit.id);
      interactionTypeRef.current = 'moving';
      initialRectRef.current = { ...hit };
    } else {
      $selectedRectId.set(null);
      interactionTypeRef.current = 'none';
    }
    drawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);

    if (!isInteractingRef.current) {
      updateCursor(coords.x, coords.y);
      return;
    }

    const start = startPosRef.current;
    const dx = coords.x - start.x;
    const dy = coords.y - start.y;

    if (interactionTypeRef.current === 'drawing') {
      const x = Math.min(start.x, coords.x);
      const y = Math.min(start.y, coords.y);
      const w = Math.abs(coords.x - start.x);
      const h = Math.abs(coords.y - start.y);

      drawingRectRef.current = { x, y, width: w, height: h };
      drawCanvas();
      return;
    }

    if (interactionTypeRef.current === 'moving' && initialRectRef.current) {
      const init = initialRectRef.current;
      const unscaledDx = dx / zoomLevel;
      const unscaledDy = dy / zoomLevel;

      const newX = Math.max(0, Math.min((width / zoomLevel) - init.width, init.x + unscaledDx));
      const newY = Math.max(0, Math.min((height / zoomLevel) - init.height, init.y + unscaledDy));

      const currentPageRects = $redactions.get()[currentPage] || [];
      const updated = currentPageRects.map(r => r.id === init.id ? { ...r, x: newX, y: newY } : r);
      $redactions.setKey(currentPage, updated);
      return;
    }

    if (interactionTypeRef.current === 'resizing' && initialRectRef.current && activeHandleRef.current) {
      const init = initialRectRef.current;
      const handle = activeHandleRef.current;
      const unscaledDx = dx / zoomLevel;
      const unscaledDy = dy / zoomLevel;

      let x = init.x;
      let y = init.y;
      let w = init.width;
      let h = init.height;

      if (handle.includes('w')) {
        const potentialW = init.width - unscaledDx;
        if (potentialW >= MIN_RECT_SIZE) {
          x = init.x + unscaledDx;
          w = potentialW;
        }
      }
      if (handle.includes('e')) {
        w = Math.max(MIN_RECT_SIZE, init.width + unscaledDx);
      }
      if (handle.includes('n')) {
        const potentialH = init.height - unscaledDy;
        if (potentialH >= MIN_RECT_SIZE) {
          y = init.y + unscaledDy;
          h = potentialH;
        }
      }
      if (handle.includes('s')) {
        h = Math.max(MIN_RECT_SIZE, init.height + unscaledDy);
      }

      const currentPageRects = $redactions.get()[currentPage] || [];
      const updated = currentPageRects.map(r => r.id === init.id ? { ...r, x, y, width: w, height: h } : r);
      $redactions.setKey(currentPage, updated);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isInteractingRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const type = interactionTypeRef.current;
    isInteractingRef.current = false;
    interactionTypeRef.current = 'none';
    activeHandleRef.current = null;

    if (type === 'drawing' && drawingRectRef.current) {
      const d = drawingRectRef.current;
      drawingRectRef.current = null;

      if (d.width >= MIN_RECT_SIZE && d.height >= MIN_RECT_SIZE) {
        pushUndoState();
        const existing = $redactions.get()[currentPage] || [];
        const newRect: RedactionRect = {
          id: crypto.randomUUID(),
          x: d.x / zoomLevel,
          y: d.y / zoomLevel,
          width: d.width / zoomLevel,
          height: d.height / zoomLevel,
          pageIndex: currentPage,
        };
        $redactions.setKey(currentPage, [...existing, newRect]);
        $selectedRectId.set(newRect.id);
      }
      drawCanvas();
      return;
    }

    if ((type === 'moving' || type === 'resizing') && initialRectRef.current) {
      const original = initialRectRef.current;
      const currentStore = $redactions.get();
      const current = (currentStore[currentPage] || []).find(r => r.id === original.id);

      if (current) {
        const hasChanged =
          Math.abs(current.x - original.x) > 0.1 ||
          Math.abs(current.y - original.y) > 0.1 ||
          Math.abs(current.width - original.width) > 0.1 ||
          Math.abs(current.height - original.height) > 0.1;

        if (hasChanged) {
          const snapshot = cloneRedactionsSnapshot(currentStore);
          snapshot[currentPage] = (snapshot[currentPage] || []).map(r =>
            r.id === original.id ? { ...original } : r
          );
          $undoStack.set([...$undoStack.get(), snapshot]);
          $redoStack.set([]);
        }
      }
      initialRectRef.current = null;
    }
  };

  return (
    <div
      className="redaction-overlay-wrapper"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width,
        height,
        zIndex: 10,
        pointerEvents: 'auto',
      }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          touchAction: 'none',
          userSelect: 'none',
          cursor: activeTool === 'draw' ? 'crosshair' : 'default',
        }}
      />
    </div>
  );
}
