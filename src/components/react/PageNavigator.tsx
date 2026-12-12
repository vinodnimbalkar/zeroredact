import React, { useEffect, useState } from 'react';
import { useStore } from '@nanostores/react';
import { $pdfBytes, $currentPage, $totalPages, $redactions } from '../../lib/store';
import { initPdfJs, loadPdf, generateThumbnail } from '../../lib/pdfUtils';
import type * as pdfjsLib from 'pdfjs-dist';

export default function PageNavigator() {
  const pdfBytes = useStore($pdfBytes);
  const currentPage = useStore($currentPage);
  const totalPages = useStore($totalPages);
  const redactions = useStore($redactions);
  
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [doc, setDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);

  useEffect(() => {
    if (pdfBytes) {
      initPdfJs();
      loadPdf(pdfBytes)
        .then(setDoc)
        .catch(err => console.error('PageNavigator loadPdf error:', err));
    }
  }, [pdfBytes]);

  useEffect(() => {
    if (doc) {
      let isMounted = true;
      const loadThumbs = async () => {
        const thumbs: Record<number, string> = {};
        for (let i = 1; i <= Math.min(doc.numPages, 50); i++) {
          try {
            const thumbUrl = await generateThumbnail(doc, i, 100);
            if (isMounted) {
              thumbs[i] = thumbUrl;
              setThumbnails({ ...thumbs });
            }
          } catch (e) {
            console.error(`Error generating thumbnail for page ${i}:`, e);
          }
        }
      };
      loadThumbs();
      return () => {
        isMounted = false;
      };
    }
  }, [doc]);

  if (totalPages <= 0) return null;

  return (
    <div className="page-navigator">
      <div className="navigator-header">
        <span>Pages ({totalPages})</span>
      </div>

      <div className="thumbnails-container">
        {Array.from({ length: totalPages }).map((_, idx) => {
          const page = idx + 1;
          const pageRedactionCount = (redactions[page] || []).length;
          return (
            <div 
              key={page}
              className={`thumbnail-wrapper ${currentPage === page ? 'active' : ''}`}
              onClick={() => $currentPage.set(page)}
              title={`Page ${page}${pageRedactionCount > 0 ? ` (${pageRedactionCount} redactions)` : ''}`}
            >
              <span className="page-num">{page}</span>
              {pageRedactionCount > 0 && (
                <span className="redaction-badge" title={`${pageRedactionCount} redactions`}>
                  {pageRedactionCount}
                </span>
              )}
              {thumbnails[page] ? (
                <img src={thumbnails[page]} alt={`Page ${page}`} className="thumbnail-img" />
              ) : (
                <div className="thumbnail-placeholder">
                  <div className="mini-spinner"></div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="nav-controls">
        <button 
          className="nav-btn"
          onClick={() => $currentPage.set(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          title="Previous Page (Up/Left)"
        >
          ← Prev
        </button>
        <span className="page-counter">{currentPage} / {totalPages}</span>
        <button 
          className="nav-btn"
          onClick={() => $currentPage.set(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          title="Next Page (Down/Right)"
        >
          Next →
        </button>
      </div>
    </div>
  );
}
