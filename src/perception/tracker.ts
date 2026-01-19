/**
 * User Activity Trackers
 * Track scroll position, focus events, and user interactions.
 */

import type { ScrollPosition, FocusEvent } from "../core/types";

export type ScrollCallback = (position: ScrollPosition) => void;
export type FocusCallback = (event: FocusEvent) => void;

/**
 * Generate a selector for an element (same logic as snapshot).
 */
function generateSelector(el: Element): string {
  if (el.id) {
    return `#${CSS.escape(el.id)}`;
  }

  const testId = el.getAttribute("data-testid");
  if (testId) {
    return `[data-testid="${CSS.escape(testId)}"]`;
  }

  const parts: string[] = [];
  let current: Element | null = el;

  while (current && current !== document.body) {
    let selector = current.tagName.toLowerCase();

    if (current.id) {
      parts.unshift(`#${CSS.escape(current.id)}`);
      break;
    }

    const className = current.classList[0];
    if (className) {
      selector += `.${CSS.escape(className)}`;
    }

    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (c) => c.tagName === current!.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }

    parts.unshift(selector);
    current = current.parentElement;
  }

  return parts.join(" > ");
}

/**
 * Create a scroll position tracker.
 * Debounced to avoid excessive events.
 */
export function createScrollTracker(
  callback: ScrollCallback,
  debounceMs = 150
): () => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const handler = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      const documentHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      );
      const viewportHeight = window.innerHeight;
      const scrollY = window.scrollY;
      const maxScroll = documentHeight - viewportHeight;
      const scrollPercent = maxScroll > 0 ? (scrollY / maxScroll) * 100 : 0;

      callback({
        scrollY,
        scrollPercent: Math.round(scrollPercent * 100) / 100,
        viewportHeight,
        documentHeight,
      });
    }, debounceMs);
  };

  window.addEventListener("scroll", handler, { passive: true });

  // Return cleanup function
  return () => {
    window.removeEventListener("scroll", handler);
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  };
}

/**
 * Create a focus/click tracker.
 * Tracks when user focuses on interactive elements.
 */
export function createFocusTracker(callback: FocusCallback): () => void {
  const handleFocus = (e: Event) => {
    const target = e.target as Element;
    if (
      !target ||
      target === document.body ||
      target === document.documentElement
    ) {
      return;
    }

    const focusEvent: FocusEvent = {
      selector: generateSelector(target),
      tagName: target.tagName.toLowerCase(),
      type: e.type as "focus" | "click" | "blur",
    };

    // Add input type if applicable
    if (target instanceof HTMLInputElement) {
      focusEvent.inputType = target.type;
    }

    callback(focusEvent);
  };

  // Track focus and click events on interactive elements
  document.addEventListener("focusin", handleFocus, { passive: true });
  document.addEventListener("click", handleFocus, { passive: true });

  return () => {
    document.removeEventListener("focusin", handleFocus);
    document.removeEventListener("click", handleFocus);
  };
}

/**
 * Detect which section of the page the user is viewing.
 * Looks for landmark elements and headings.
 */
export function detectVisibleSection(): string | null {
  const landmarks = document.querySelectorAll(
    "main, section[id], article[id], div[id], h1, h2, h3"
  );

  for (const el of Array.from(landmarks)) {
    const rect = el.getBoundingClientRect();
    // If element is in the top half of viewport
    if (rect.top >= 0 && rect.top < window.innerHeight / 2) {
      if (el.id) {
        return `#${el.id}`;
      }
      if (el.tagName.match(/^H[1-3]$/)) {
        return el.textContent?.slice(0, 50) || null;
      }
    }
  }

  return null;
}
