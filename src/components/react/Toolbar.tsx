import React from 'react';
import { useStore } from '@nanostores/react';
import { 
  $activeTool, 
  $zoomLevel, 
  $currentPage, 
  $totalPages, 
  $undoStack, 
  $redoStack, 
  $selectedRectId,
  undo, 
  redo, 
  removeRedaction,
  clearRedactions 
} from '../../lib/store';

export default function Toolbar() {
  const activeTool = useStore($activeTool);
  const zoomLevel = useStore($zoomLevel);
  const currentPage = useStore($currentPage);
  const totalPages = useStore($totalPages);
  const undoStack = useStore($undoStack);
  const redoStack = useStore($redoStack);
  const selectedRectId = useStore($selectedRectId);

  const canUndo = undoStack.length > 0;
  const canRedo = redoStack.length > 0;

  const handleZoomIn = () => $zoomLevel.set(Math.min(Number((zoomLevel + 0.25).toFixed(2)), 3.0));
  const handleZoomOut = () => $zoomLevel.set(Math.max(Number((zoomLevel - 0.25).toFixed(2)), 0.5));
  const handleZoomFit = () => $zoomLevel.set(1.0);

  const handleDeleteSelected = () => {
    if (selectedRectId) {
      removeRedaction(currentPage, selectedRectId);
    }
  };

  return (
    <div className="toolbar">
      {/* Mode Selector */}
      <div className="tool-group">
        <button 
          className={`tool-btn ${activeTool === 'draw' ? 'active' : ''}`} 
          onClick={() => $activeTool.set('draw')}
          title="Draw Redaction Box (Shortcut: D)"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19l7-7 3 3-7 7-3-3z"></path>
            <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path>
            <path d="M2 2l7.586 7.586"></path>
            <circle cx="11" cy="11" r="2"></circle>
          </svg>
          <span>Draw Box</span>
        </button>
        <button 
          className={`tool-btn ${activeTool === 'select' ? 'active' : ''}`} 
          onClick={() => $activeTool.set('select')}
          title="Select / Move / Resize (Shortcut: S or V)"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3l7 18 3-7 7-3L3 3z"></path>
          </svg>
          <span>Select / Move</span>
        </button>
      </div>

      {/* Undo / Redo / Delete */}
      <div className="tool-group">
        <button 
          className="tool-btn" 
          onClick={() => undo()}
          disabled={!canUndo}
          title="Undo last action (Ctrl+Z / Cmd+Z)"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="1 4 1 10 7 10"></polyline>
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
          </svg>
          <span>Undo</span>
        </button>
        <button 
          className="tool-btn" 
          onClick={() => redo()}
          disabled={!canRedo}
          title="Redo action (Ctrl+Y / Cmd+Shift+Z)"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10"></polyline>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
          </svg>
          <span>Redo</span>
        </button>
        {selectedRectId && (
          <button 
            className="tool-btn danger" 
            onClick={handleDeleteSelected}
            title="Delete selected box (Delete / Backspace)"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
            <span>Delete Selected</span>
          </button>
        )}
        <button 
          className="tool-btn danger" 
          onClick={() => {
            if (confirm(`Clear all redaction boxes on Page ${currentPage}?`)) {
              clearRedactions(currentPage);
            }
          }}
          title="Clear all redactions on this page"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
          <span>Clear Page</span>
        </button>
      </div>

      {/* Zoom Controls */}
      <div className="tool-group">
        <button className="tool-btn icon-only" onClick={handleZoomOut} title="Zoom Out (-)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
        </button>
        <span className="zoom-text">{Math.round(zoomLevel * 100)}%</span>
        <button className="tool-btn icon-only" onClick={handleZoomIn} title="Zoom In (+)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="11" y1="8" x2="11" y2="14"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
        </button>
        <button className="tool-btn" onClick={handleZoomFit} title="Reset Zoom to 100%">
          Fit (100%)
        </button>
      </div>

      {/* Page Info */}
      <div className="tool-group page-info">
        Page {currentPage} of {totalPages || 1}
      </div>
    </div>
  );
}
