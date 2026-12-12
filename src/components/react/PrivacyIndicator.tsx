import React from 'react';

export default function PrivacyIndicator() {
  return (
    <div className="privacy-indicator" title="Your files never leave your device. All processing is done locally in your browser.">
      <div className="pulse-dot"></div>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2ed573" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
      </svg>
      <span>100% Client-Side</span>
    </div>
  );
}
