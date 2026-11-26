const STYLE_ID = 'focustube-injected-styles';

export function ensureFocusTubeStyles(): void {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .ft-hidden {
      display: none !important;
    }

    .ft-blurred {
      position: relative !important;
    }

    .ft-thumb-host {
      position: relative !important;
      overflow: hidden !important;
    }

    .ft-blurred .ft-thumb-host img,
    .ft-blurred .ft-thumb-host yt-image,
    .ft-blurred .ft-thumb-host .yt-core-image {
      filter: blur(20px) saturate(0.35) !important;
      transition: filter 150ms ease !important;
    }

    .ft-blurred.ft-blur-titles #video-title,
    .ft-blurred.ft-blur-titles .yt-lockup-metadata-view-model__title {
      filter: blur(6px) !important;
      transition: filter 150ms ease !important;
    }

    .ft-overlay {
      position: absolute;
      inset: 0;
      z-index: 40;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 12px;
      border-radius: 8px;
      background: rgba(17, 17, 17, 0.78);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: #F3F3EF;
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      text-align: center;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .ft-overlay-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #F3F3EF;
    }

    .ft-overlay-dot {
      width: 7px;
      height: 7px;
      border-radius: 9999px;
      background: #E53935;
      flex-shrink: 0;
    }

    .ft-overlay-category {
      font-family: Inter, system-ui, -apple-system, sans-serif;
      font-size: 11px;
      font-weight: 500;
      color: #D3D3CD;
      max-width: 90%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ft-overlay-actions {
      position: absolute;
      right: 8px;
      bottom: 8px;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .ft-btn {
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(21, 21, 21, 0.9);
      color: #F3F3EF;
      border-radius: 4px;
      padding: 3px 7px;
      font-family: "IBM Plex Mono", ui-monospace, monospace;
      font-size: 10px;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      cursor: pointer;
    }

    .ft-btn:hover {
      background: #2C2C2A;
      border-color: #A3A39D;
    }

    .ft-menu {
      position: absolute;
      bottom: 36px;
      right: 8px;
      z-index: 50;
      width: 210px;
      padding: 6px;
      border-radius: 6px;
      background: #151515;
      color: #F3F3EF;
      border: 1px solid #333333;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      font-size: 12px;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .ft-menu-header {
      padding: 4px 6px 6px;
      border-bottom: 1px solid #2A2A2A;
      font-family: "IBM Plex Mono", ui-monospace, monospace;
      font-size: 10px;
      color: #A3A39D;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .ft-menu-item {
      appearance: none;
      background: transparent;
      border: none;
      color: #F3F3EF;
      text-align: left;
      padding: 6px 8px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }

    .ft-menu-item:hover {
      background: #262624;
    }
  `;
  document.head.appendChild(style);
}
