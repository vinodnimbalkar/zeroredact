import type { RedactionRect } from './store';

export function canvasToPdfPoints(rect: RedactionRect, scale: number): RedactionRect {
  return {
    ...rect,
    x: rect.x / scale,
    y: rect.y / scale,
    width: rect.width / scale,
    height: rect.height / scale,
  };
}

export function pdfToCanvasPixels(rect: RedactionRect, scale: number): RedactionRect {
  return {
    ...rect,
    x: rect.x * scale,
    y: rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  };
}
