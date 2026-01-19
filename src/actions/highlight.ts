/**
 * Highlight Element Action
 * Draws a visual indicator around elements.
 */

import type { HighlightOptions } from "../core/types";

// Store active highlights for cleanup
const activeHighlights = new Map<string, HTMLElement>();

// Default styles
const DEFAULT_COLOR = "#8b5cf6"; // Purple
const DEFAULT_DURATION = 5000;

/**
 * Create CSS styles for highlight elements.
 */
function injectStyles(): void {
  if (document.getElementById("portal-highlight-styles")) return;

  const style = document.createElement("style");
  style.id = "portal-highlight-styles";
  style.textContent = `
    @keyframes portal-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.8; transform: scale(1.02); }
    }

    .portal-highlight {
      position: absolute;
      pointer-events: none;
      z-index: 999998;
      border-radius: 4px;
      box-sizing: border-box;
      transition: opacity 0.3s ease;
    }

    .portal-highlight--pulse {
      animation: portal-pulse 1.5s ease-in-out infinite;
    }

    .portal-highlight__tooltip {
      position: absolute;
      bottom: 100%;
      left: 50%;
      transform: translateX(-50%);
      margin-bottom: 8px;
      padding: 8px 12px;
      background: #1f2937;
      color: #fff;
      font-size: 14px;
      font-family: system-ui, -apple-system, sans-serif;
      border-radius: 6px;
      white-space: nowrap;
      max-width: 300px;
      overflow: hidden;
      text-overflow: ellipsis;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }

    .portal-highlight__tooltip::after {
      content: '';
      position: absolute;
      top: 100%;
      left: 50%;
      transform: translateX(-50%);
      border: 6px solid transparent;
      border-top-color: #1f2937;
    }

    .portal-highlight--fade-out {
      opacity: 0 !important;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Find element by selector, handling errors gracefully.
 */
function findElement(selector: string): Element | null {
  try {
    return document.querySelector(selector);
  } catch (err) {
    console.warn(`[Portal] Invalid selector: ${selector}`);
    return null;
  }
}

/**
 * Highlight an element with a visual border and optional tooltip.
 * @returns Cleanup function to remove highlight
 */
export function highlightElement(
  selector: string,
  message?: string,
  options: HighlightOptions = {}
): (() => void) | null {
  injectStyles();

  const element = findElement(selector);
  if (!element) {
    console.warn(`[Portal] Element not found: ${selector}`);
    return null;
  }

  // Remove any existing highlight on this selector
  clearHighlight(selector);

  const color = options.color || DEFAULT_COLOR;
  const duration = options.duration ?? DEFAULT_DURATION;
  const pulse = options.pulse !== false;

  // Get element position
  const rect = element.getBoundingClientRect();
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;

  // Create highlight container
  const highlight = document.createElement("div");
  highlight.className = `portal-highlight${
    pulse ? " portal-highlight--pulse" : ""
  }`;
  highlight.style.cssText = `
    top: ${rect.top + scrollY - 4}px;
    left: ${rect.left + scrollX - 4}px;
    width: ${rect.width + 8}px;
    height: ${rect.height + 8}px;
    border: 3px solid ${color};
    box-shadow: 0 0 0 4px ${color}33, 0 0 20px ${color}66;
  `;

  // Add tooltip if message provided
  if (message) {
    const tooltip = document.createElement("div");
    tooltip.className = "portal-highlight__tooltip";
    tooltip.textContent = message;
    highlight.appendChild(tooltip);
  }

  document.body.appendChild(highlight);
  activeHighlights.set(selector, highlight);

  // Auto-remove after duration
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  if (duration > 0) {
    timeoutId = setTimeout(() => {
      highlight.classList.add("portal-highlight--fade-out");
      setTimeout(() => {
        clearHighlight(selector);
      }, 300);
    }, duration);
  }

  // Return cleanup function
  return () => {
    if (timeoutId) clearTimeout(timeoutId);
    clearHighlight(selector);
  };
}

/**
 * Remove highlight from a specific selector.
 */
export function clearHighlight(selector: string): void {
  const highlight = activeHighlights.get(selector);
  if (highlight) {
    highlight.remove();
    activeHighlights.delete(selector);
  }
}

/**
 * Remove all active highlights.
 */
export function clearAllHighlights(): void {
  activeHighlights.forEach((highlight) => highlight.remove());
  activeHighlights.clear();
}
