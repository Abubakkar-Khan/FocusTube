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

    .ft-blurred ytd-thumbnail,
    .ft-blurred yt-thumbnail-view-model,
    .ft-blurred #thumbnail,
    .ft-blurred img {
      filter: blur(18px) saturate(0.4) !important;
      transition: filter 150ms ease !important;
    }

    .ft-blurred.ft-blur-titles #video-title,
    .ft-blurred.ft-blur-titles .yt-lockup-metadata-view-model__title {
      filter: blur(6px) !important;
      transition: filter 150ms ease !important;
    }

    .ft-overlay {
      position: absolute;
      inset: 8px 8px auto 8px;
      z-index: 40;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 4px;
      background: rgba(21, 21, 21, 0.9);
      color: #F3F3EF;
      border: 1px solid #333333;
      font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      line-height: 1.3;
      pointer-events: auto;
    }

    .ft-overlay-reason {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
      min-width: 0;
    }

    .ft-overlay-dot {
      width: 6px;
      height: 6px;
      border-radius: 9999px;
      background: #E53935;
      flex-shrink: 0;
    }

    .ft-overlay-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .ft-btn {
      appearance: none;
      border: 1px solid #444440;
      background: #1B1B1B;
      color: #F3F3EF;
      border-radius: 4px;
      padding: 2px 6px;
      font-family: inherit;
      font-size: 10px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      cursor: pointer;
    }

    .ft-btn:hover {
      background: #2C2C2A;
      border-color: #777772;
    }

    .ft-menu {
      position: absolute;
      top: 38px;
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
