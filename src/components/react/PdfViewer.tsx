import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '@nanostores/react';
import { $pdfBytes, $currentPage, $zoomLevel, $totalPages } from '../../lib/store';
import { initPdfJs, loadPdf, renderPage } from '../../lib/pdfUtils';
import type * as pdfjsLib from 'pdfjs-dist';

export default function PdfViewer({ onDimensionsChange }: { onDimensionsChange: (dims: { width: number, height: number }) => void }) {
  const pdfBytes = useStore($pdfBytes);
  const currentPage = useStore($currentPage);
  const zoomLevel = useStore($zoomLevel);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initPdfJs();
    let cancelled = false;

    if (!pdfBytes) {
      setPdfDoc(null);
      return;
    }

    loadPdf(pdfBytes).then(doc => {
      if (!cancelled) {
        setPdfDoc(doc);
        $totalPages.set(doc.numPages);
        setError(null);
      }
    }).catch(err => {
      console.error('Failed to load PDF in viewer:', err);
      if (!cancelled) {
        setError(err?.message || 'Failed to load PDF');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pdfBytes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdfDoc || !canvas) return;

    setLoading(true);
    setError(null);

    const handle = renderPage(pdfDoc, currentPage, canvas, zoomLevel);

    handle.promise.then(dims => {
      onDimensionsChange(dims);
      setLoading(false);
    }).catch(err => {
      const message = String(err?.message || err || '');
      // Ignore expected cancellations when page/zoom changes quickly
      if (message.includes('Rendering cancelled') || message.includes('Cancelled before render')) {
        return;
      }
      console.error('Failed to render page:', err);
      setError(message || 'Failed to render page');
      setLoading(false);
    });

    return () => {
      handle.cancel();
    };
  }, [pdfDoc, currentPage, zoomLevel, onDimensionsChange]);

  return (
    <div className="pdf-viewer-wrapper" style={{ position: 'relative' }}>
      {loading && (
        <div className="loading-spinner">
          <div className="spinner-ring"></div>
          <span>Rendering page...</span>
        </div>
      )}
      {error && !loading && (
        <div className="loading-spinner" style={{ background: 'rgba(80, 0, 0, 0.9)' }}>
          <span>⚠️ {error}</span>
        </div>
      )}
      <canvas id="pdf-render-canvas" ref={canvasRef} style={{ display: 'block', margin: '0 auto' }} />
    </div>
  );
}
