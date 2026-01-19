/**
 * Developer Overlay
 * Shows when AI is viewing the page.
 */

import type { OverlayConfig } from "../core/types";

let activeOverlay: HTMLElement | null = null;

const DEFAULT_COLOR = "rgba(128, 0, 255, 0.08)";
const DEFAULT_MESSAGE = "AI Assistant is viewing this page";

/**
 * Show the viewing overlay.
 */
export function showOverlay(config: OverlayConfig = {}): void {
  if (activeOverlay) return;

  const color = config.color || DEFAULT_COLOR;
  const message = config.message || DEFAULT_MESSAGE;
  const position = config.position || "bottom";

  // Create overlay container
  const overlay = document.createElement("div");
  overlay.id = "portal-overlay";
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: ${color};
    pointer-events: none;
    z-index: 999990;
    transition: opacity 0.3s ease;
  `;

  // Create message bar
  const bar = document.createElement("div");
  const isTop = position === "top";
  bar.style.cssText = `
    position: fixed;
    ${isTop ? "top: 0" : "bottom: 0"};
    left: 0;
    right: 0;
    padding: 10px 16px;
    background: linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%);
    color: #fff;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 13px;
    font-weight: 500;
    text-align: center;
    z-index: 999991;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    box-shadow: 0 2px 10px rgba(139, 92, 246, 0.3);
  `;

  // Add pulsing dot
  const dot = document.createElement("span");
  dot.style.cssText = `
    width: 8px;
    height: 8px;
    background: #22c55e;
    border-radius: 50%;
    animation: portal-overlay-pulse 1.5s ease-in-out infinite;
  `;

  // Inject animation
  if (!document.getElementById("portal-overlay-styles")) {
    const style = document.createElement("style");
    style.id = "portal-overlay-styles";
    style.textContent = `
      @keyframes portal-overlay-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.6; transform: scale(1.2); }
      }
    `;
    document.head.appendChild(style);
  }

  bar.appendChild(dot);
  bar.appendChild(document.createTextNode(message));

  overlay.appendChild(bar);
  document.body.appendChild(overlay);
  activeOverlay = overlay;
}

/**
 * Hide the viewing overlay.
 */
export function hideOverlay(): void {
  if (activeOverlay) {
    activeOverlay.style.opacity = "0";
    setTimeout(() => {
      if (activeOverlay) {
        activeOverlay.remove();
        activeOverlay = null;
      }
    }, 300);
  }
}

/**
 * Check if overlay is currently shown.
 */
export function isOverlayVisible(): boolean {
  return activeOverlay !== null;
}
