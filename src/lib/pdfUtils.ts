import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import type { RedactionRect } from './store';

let pdfJsInitialized = false;

export function initPdfJs() {
  if (typeof window === 'undefined') return;
  if (!pdfJsInitialized) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    pdfJsInitialized = true;
  }
}

/**
 * Clone incoming PDF bytes so PDF.js worker transfers never detach app state.
 */
export function clonePdfBytes(bytes: ArrayBuffer | Uint8Array): Uint8Array {
  if (bytes instanceof Uint8Array) {
    return bytes.slice();
  }
  return new Uint8Array(bytes.slice(0));
}

/**
 * Loads a PDF document using PDF.js.
 * Always clones the buffer before passing to PDF.js worker to prevent detachment.
 */
export async function loadPdf(bytes: ArrayBuffer | Uint8Array): Promise<pdfjsLib.PDFDocumentProxy> {
  initPdfJs();
  const data = clonePdfBytes(bytes);
  const loadingTask = pdfjsLib.getDocument({ data });
  return await loadingTask.promise;
}

export type PageRenderHandle = {
  promise: Promise<{ width: number; height: number }>;
  cancel: () => void;
};

/**
 * Renders a specific PDF page to an HTML canvas element.
 * Returns a cancelable handle so React effects can abort in-flight work.
 */
export function renderPage(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNum: number,
  canvas: HTMLCanvasElement,
  scale: number = 1
): PageRenderHandle {
  initPdfJs();

  let renderTask: pdfjsLib.RenderTask | null = null;
  let cancelled = false;

  const promise = (async () => {
    const page = await pdf.getPage(pageNum);
    if (cancelled) {
      throw new Error('Cancelled before render');
    }

    const viewport = page.getViewport({ scale });
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not get canvas 2D context');

    const devicePixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(viewport.width * devicePixelRatio);
    canvas.height = Math.floor(viewport.height * devicePixelRatio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

    // pdf.js v6 expects an explicit canvas; cancel any prior use of this canvas first.
    renderTask = page.render({
      canvas,
      canvasContext: context,
      viewport,
    });

    await renderTask.promise;
    return { width: viewport.width, height: viewport.height };
  })();

  return {
    promise,
    cancel: () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore cancel races
      }
    },
  };
}

/**
 * Gets the unscaled dimensions of a page in PDF points.
 */
export async function getPageDimensions(pdf: pdfjsLib.PDFDocumentProxy, pageNum: number) {
  const page = await pdf.getPage(pageNum);
  const viewport = page.getViewport({ scale: 1 });
  return { width: viewport.width, height: viewport.height };
}

/**
 * Generates a thumbnail image data URL for a given PDF page.
 */
export async function generateThumbnail(pdf: pdfjsLib.PDFDocumentProxy, pageNum: number, maxWidth: number = 100): Promise<string> {
  initPdfJs();
  const page = await pdf.getPage(pageNum);
  const unscaledViewport = page.getViewport({ scale: 1 });
  const scale = maxWidth / unscaledViewport.width;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not get canvas context for thumbnail');

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.8);
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Failed to rasterize page for export. Try a smaller zoom or fewer pages.'));
        return;
      }
      try {
        resolve(new Uint8Array(await blob.arrayBuffer()));
      } catch (err) {
        reject(err);
      }
    }, 'image/png');
  });
}

/**
 * Flattens and permanently redacts the PDF.
 * Rasterizes each page with redactions drawn directly onto pixel data,
 * destroying underlying text and metadata completely.
 */
export async function flattenAndExport(
  originalBytes: ArrayBuffer | Uint8Array,
  redactionsByPage: Record<number, RedactionRect[]>,
  exportScale: number = 2.0
): Promise<Uint8Array> {
  initPdfJs();
  const pdfJsDoc = await loadPdf(originalBytes);
  const pdfDoc = await PDFDocument.create();

  for (let i = 1; i <= pdfJsDoc.numPages; i++) {
    const page = await pdfJsDoc.getPage(i);
    const unscaledViewport = page.getViewport({ scale: 1.0 });
    const exportViewport = page.getViewport({ scale: exportScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(exportViewport.width);
    canvas.height = Math.floor(exportViewport.height);

    const context = canvas.getContext('2d');
    if (!context) continue;

    await page.render({
      canvas,
      canvasContext: context,
      viewport: exportViewport,
    }).promise;

    const redactions = redactionsByPage[i] || [];
    context.fillStyle = '#000000';
    for (const rect of redactions) {
      context.fillRect(
        Math.round(rect.x * exportScale),
        Math.round(rect.y * exportScale),
        Math.round(rect.width * exportScale),
        Math.round(rect.height * exportScale)
      );
    }

    const pngBytes = await canvasToPngBytes(canvas);
    const embeddedImage = await pdfDoc.embedPng(pngBytes);
    const newPage = pdfDoc.addPage([unscaledViewport.width, unscaledViewport.height]);
    newPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: unscaledViewport.width,
      height: unscaledViewport.height,
    });
  }

  const saved = await pdfDoc.save();
  return saved instanceof Uint8Array ? saved : new Uint8Array(saved);
}
