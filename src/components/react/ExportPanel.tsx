import React, { useState } from 'react';
import { useStore } from '@nanostores/react';
import { $pdfBytes, $redactions, $file, $currentPage } from '../../lib/store';
import { flattenAndExport } from '../../lib/pdfUtils';

function toPdfBlob(bytes: Uint8Array): Blob {
  // Copy into a detached ArrayBuffer so BlobPart typing/runtime stays stable.
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'application/pdf' });
}

export default function ExportPanel() {
  const pdfBytes = useStore($pdfBytes);
  const redactions = useStore($redactions);
  const file = useStore($file);
  const currentPage = useStore($currentPage);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<string>('');
  const [exportSuccess, setExportSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalRedactions = Object.values(redactions).reduce((acc, curr) => acc + (curr ? curr.length : 0), 0);
  const currentPageRedactions = (redactions[currentPage] || []).length;

  const handleExport = async () => {
    if (!pdfBytes) {
      setErrorMessage('No PDF document loaded.');
      return;
    }

    setIsExporting(true);
    setExportProgress('Rasterizing & flattening pages...');
    setErrorMessage(null);
    setExportSuccess(false);

    try {
      await new Promise(r => setTimeout(r, 60));

      const exportedBytes = await flattenAndExport(pdfBytes, redactions, 2.0);

      setExportProgress('Preparing download...');
      const blob = toPdfBlob(exportedBytes);
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      const originalName = file?.name || 'document.pdf';
      const cleanName = originalName.replace(/\.pdf$/i, '');
      a.download = `redacted_${cleanName}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 10000);

      setExportSuccess(true);
    } catch (err: any) {
      console.error('Export failed:', err);
      setErrorMessage(err?.message || 'Export failed. Please check browser console for details.');
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  return (
    <div className="export-panel glass-card">
      <h3>Export Document</h3>

      <div className="redaction-stats">
        <div className="stat-row">
          <span className="stat-label">Total Redactions:</span>
          <span className="stat-value">{totalRedactions}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">On Current Page:</span>
          <span className="stat-value">{currentPageRedactions}</span>
        </div>
      </div>

      <div className="export-security-note">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
        </svg>
        <span><strong>True Permanent Redaction:</strong> Pages are rendered to images and flattened into a new PDF. Underneath text is destroyed.</span>
      </div>

      {errorMessage && (
        <div className="export-error">
          ⚠️ {errorMessage}
        </div>
      )}

      {exportSuccess && (
        <div className="export-success">
          ✅ Redacted PDF downloaded successfully!
        </div>
      )}

      <button
        className="primary-btn export-btn"
        onClick={handleExport}
        disabled={isExporting || !pdfBytes}
      >
        {isExporting ? (
          <span className="export-btn-loading">
            <span className="btn-spinner"></span>
            <span>{exportProgress || 'Flattening PDF...'}</span>
          </span>
        ) : (
          <span>Download Redacted PDF</span>
        )}
      </button>

      <div className="privacy-reminder">
        🔒 100% processed locally on your device
      </div>
    </div>
  );
}
