/**
 * Ghost Cursor / Guidance
 * Shows a visual pointer to guide users.
 */

import type { GuidanceOptions } from "../core/types";

// Store active guidance for cleanup
let activeGuidance: HTMLElement | null = null;

/**
 * Inject styles for guidance cursor.
 */
function injectStyles(): void {
  if (document.getElementById("portal-guidance-styles")) return;

  const style = document.createElement("style");
  style.id = "portal-guidance-styles";
  style.textContent = `
    @keyframes portal-guidance-pulse {
      0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
      50% { transform: translate(-50%, -50%) scale(1.2); opacity: 0.8; }
    }

    @keyframes portal-guidance-ping {
      0% { transform: translate(-50%, -50%) scale(1); opacity: 0.6; }
      100% { transform: translate(-50%, -50%) scale(2); opacity: 0; }
    }

    .portal-guidance {
      position: fixed;
      z-index: 999999;
      pointer-events: none;
    }

    .portal-guidance__cursor {
      position: absolute;
      top: 0;
      left: 0;
      width: 40px;
      height: 40px;
      background: radial-gradient(circle, #8b5cf6 0%, #7c3aed 50%, transparent 70%);
      border-radius: 50%;
      transform: translate(-50%, -50%);
      animation: portal-guidance-pulse 1.5s ease-in-out infinite;
    }

    .portal-guidance__ping {
      position: absolute;
      top: 0;
      left: 0;
      width: 40px;
      height: 40px;
      background: rgba(139, 92, 246, 0.4);
      border-radius: 50%;
      transform: translate(-50%, -50%);
      animation: portal-guidance-ping 1.5s ease-out infinite;
    }

    .portal-guidance__label {
      position: absolute;
      top: 30px;
      left: 0;
      transform: translateX(-50%);
      padding: 6px 12px;
      background: #1f2937;
      color: #fff;
      font-size: 13px;
      font-family: system-ui, -apple-system, sans-serif;
      border-radius: 6px;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }

    .portal-guidance--fade-out {
      opacity: 0;
      transition: opacity 0.3s ease;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Show a guidance cursor at specific coordinates.
 * @returns Cleanup function
 */
export function showGuidance(options: GuidanceOptions): () => void {
  injectStyles();
  clearGuidance();

  const { x, y, label, duration = 3000 } = options;

  // Create guidance container
  const guidance = document.createElement("div");
  guidance.className = "portal-guidance";
  guidance.style.left = `${x}px`;
  guidance.style.top = `${y}px`;

  // Add ping effect
  const ping = document.createElement("div");
  ping.className = "portal-guidance__ping";
  guidance.appendChild(ping);

  // Add cursor
  const cursor = document.createElement("div");
  cursor.className = "portal-guidance__cursor";
  guidance.appendChild(cursor);

  // Add label if provided
  if (label) {
    const labelEl = document.createElement("div");
    labelEl.className = "portal-guidance__label";
    labelEl.textContent = label;
    guidance.appendChild(labelEl);
  }

  document.body.appendChild(guidance);
  activeGuidance = guidance;

  // Auto-remove after duration
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  if (duration > 0) {
    timeoutId = setTimeout(() => {
      guidance.classList.add("portal-guidance--fade-out");
      setTimeout(clearGuidance, 300);
    }, duration);
  }

  return () => {
    if (timeoutId) clearTimeout(timeoutId);
    clearGuidance();
  };
}

/**
 * Clear active guidance.
 */
export function clearGuidance(): void {
  if (activeGuidance) {
    activeGuidance.remove();
    activeGuidance = null;
  }
}
