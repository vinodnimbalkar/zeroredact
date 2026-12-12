import React, { useState } from 'react';
import { useStore } from '@nanostores/react';
import { $appState, $file } from '../../lib/store';
import FileUpload from './FileUpload';
import Toolbar from './Toolbar';
import PageNavigator from './PageNavigator';
import PdfViewer from './PdfViewer';
import RedactionCanvas from './RedactionCanvas';
import ExportPanel from './ExportPanel';
import PrivacyIndicator from './PrivacyIndicator';

export default function RedactionApp() {
  const appState = useStore($appState);
  const file = useStore($file);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const resetApp = () => {
    if (confirm('Are you sure you want to open a new file? Any unsaved redactions will be lost.')) {
      window.location.reload();
    }
  };

  if (appState === 'idle') {
    return <FileUpload />;
  }

  return (
    <div className="redaction-app-layout">
      {/* Top Application Header / Toolbar */}
      <header className="app-header">
        <Toolbar />
        <button className="new-file-btn" onClick={resetApp} title="Upload a different PDF">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
          <span>New File</span>
        </button>
      </header>
      
      {/* Main Workspace Area */}
      <div className="app-main-content">
        {/* Left Sidebar: Page Thumbnails */}
        <aside className="sidebar">
          <PageNavigator />
        </aside>
        
        {/* Center: Canvas Document Stage */}
        <main className="editor-area">
          <div className="document-stage-wrapper">
            <div 
              className="document-stage" 
              style={{ 
                position: 'relative', 
                width: dimensions.width > 0 ? `${dimensions.width}px` : 'auto', 
                height: dimensions.height > 0 ? `${dimensions.height}px` : 'auto', 
                margin: '0 auto' 
              }}
            >
              <PdfViewer onDimensionsChange={setDimensions} />
              {dimensions.width > 0 && dimensions.height > 0 && (
                <RedactionCanvas width={dimensions.width} height={dimensions.height} />
              )}
            </div>
          </div>
        </main>
        
        {/* Right Panel: Export & Statistics */}
        <aside className="right-panel">
          <ExportPanel />
        </aside>
      </div>
      
      <PrivacyIndicator />
    </div>
  );
}
