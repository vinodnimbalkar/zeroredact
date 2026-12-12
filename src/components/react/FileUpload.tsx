import React, { useState, useCallback } from 'react';
import { validateFile } from '../../lib/fileDetector';
import { $file, $pdfBytes, $fileType, $appState, $currentPage, $redactions, $undoStack, $redoStack, $selectedRectId } from '../../lib/store';

export default function FileUpload() {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleFile = async (file: File) => {
    const { valid, error: validationError } = validateFile(file);
    if (!valid) {
      setError(validationError || 'Invalid file format');
      return;
    }
    
    setError(null);
    setIsLoading(true);

    try {
      // Keep an owned copy so PDF.js worker transfers never detach app state.
      const arrayBuffer = (await file.arrayBuffer()).slice(0);
      $file.set(file);
      $fileType.set('pdf');
      $currentPage.set(1);
      $redactions.set({});
      $undoStack.set([]);
      $redoStack.set([]);
      $selectedRectId.set(null);
      $pdfBytes.set(arrayBuffer);
      $appState.set('editing');
    } catch (err: any) {
      console.error('Error reading file:', err);
      setError('Could not read PDF file. Please try another file.');
    } finally {
      setIsLoading(false);
    }
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, []);

  return (
    <div className="file-upload-container">
      <div 
        className={`drop-zone ${isDragging ? 'dragging' : ''} ${isLoading ? 'loading' : ''}`}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => !isLoading && document.getElementById('file-input')?.click()}
      >
        <input 
          id="file-input" 
          type="file" 
          accept=".pdf,application/pdf" 
          onChange={(e) => e.target.files && e.target.files.length > 0 && handleFile(e.target.files[0])}
          style={{ display: 'none' }} 
        />
        
        <div className="upload-icon">
          {isLoading ? (
            <div className="upload-spinner"></div>
          ) : (
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
          )}
        </div>
        
        <h3>{isLoading ? 'Opening Document...' : 'Drag & Drop your PDF here'}</h3>
        <p>{isLoading ? 'Preparing canvas in browser memory' : 'or click to browse files from your computer'}</p>
        
        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}
      </div>

      <div className="privacy-badge-container">
        <div className="privacy-badge">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00e68a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          <div>
            <strong>100% Client-Side Privacy:</strong> Your document is processed strictly in your browser memory. Nothing is uploaded to any server.
          </div>
        </div>
      </div>
    </div>
  );
}
