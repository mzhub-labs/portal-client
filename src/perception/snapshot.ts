/**
 * DOM Snapshot Utilities
 * Creates semantic or full snapshots of the current page state.
 */

import type {
  SemanticElement,
  DomSnapshot,
  PrivacyConfig,
} from "../core/types";

// Default selectors for sensitive content that should be masked
const DEFAULT_MASK_SELECTORS = [
  'input[type="password"]',
  'input[type="credit-card"]',
  'input[name*="card"]',
  'input[name*="cvv"]',
  'input[name*="cvc"]',
  'input[name*="ssn"]',
  'input[autocomplete="cc-number"]',
  'input[autocomplete="cc-csc"]',
  "[data-sensitive]",
  "[data-private]",
];

// Interactive element tags
const INTERACTIVE_TAGS = new Set([
  "A",
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "LABEL",
  "DETAILS",
  "SUMMARY",
  "DIALOG",
]);

// Interactive roles
const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "menuitem",
  "option",
  "tab",
  "checkbox",
  "radio",
  "switch",
  "textbox",
  "combobox",
  "listbox",
]);

/**
 * Check if an element is currently visible in the viewport.
 */
function isElementVisible(el: Element): boolean {
  const style = window.getComputedStyle(el);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    style.opacity === "0"
  ) {
    return false;
  }

  // Check aria-hidden
  if (el.getAttribute("aria-hidden") === "true") {
    return false;
  }

  const rect = el.getBoundingClientRect();

  // Element has no dimensions
  if (rect.width === 0 && rect.height === 0) {
    return false;
  }

  return true;
}

/**
 * Check if element is in the current viewport.
 */
function isInViewport(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return (
    rect.top < window.innerHeight &&
    rect.bottom > 0 &&
    rect.left < window.innerWidth &&
    rect.right > 0
  );
}

/**
 * Check if an element is interactive.
 */
function isInteractive(el: Element): boolean {
  if (INTERACTIVE_TAGS.has(el.tagName)) {
    return true;
  }

  const role = el.getAttribute("role");
  if (role && INTERACTIVE_ROLES.has(role)) {
    return true;
  }

  // Check for click handlers (contenteditable, tabindex, etc)
  if (el.hasAttribute("onclick") || el.hasAttribute("tabindex")) {
    return true;
  }

  return false;
}

/**
 * Generate a unique CSS selector for an element.
 */
function generateSelector(el: Element): string {
  // Prefer ID if available and unique
  if (el.id) {
    return `#${CSS.escape(el.id)}`;
  }

  // Use data-testid if available
  const testId = el.getAttribute("data-testid");
  if (testId) {
    return `[data-testid="${CSS.escape(testId)}"]`;
  }

  // Build path from ancestors
  const parts: string[] = [];
  let current: Element | null = el;

  while (current && current !== document.body) {
    let selector = current.tagName.toLowerCase();

    if (current.id) {
      parts.unshift(`#${CSS.escape(current.id)}`);
      break;
    }

    // Add class for specificity (first class only)
    const className = current.classList[0];
    if (className) {
      selector += `.${CSS.escape(className)}`;
    }

    // Add nth-child if needed for uniqueness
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
 * Check if element content should be masked.
 */
function shouldMask(el: Element, config: PrivacyConfig): boolean {
  const allMaskSelectors = [
    ...(config.maskDefaults !== false ? DEFAULT_MASK_SELECTORS : []),
    ...(config.mask || []),
  ];

  for (const selector of allMaskSelectors) {
    try {
      if (el.matches(selector)) {
        return true;
      }
    } catch {
      // Invalid selector, skip
    }
  }

  return false;
}

/**
 * Get text content, truncated and optionally masked.
 */
function getTextContent(
  el: Element,
  config: PrivacyConfig,
  maxLength = 200
): string {
  if (shouldMask(el, config)) {
    return "[REDACTED]";
  }

  // For inputs, get value
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const value = el.value;
    if (shouldMask(el, config)) {
      return "[REDACTED]";
    }
    return value.length > maxLength ? value.slice(0, maxLength) + "..." : value;
  }

  // Get visible text content
  const text = el.textContent?.trim() || "";
  return text.length > maxLength ? text.slice(0, maxLength) + "..." : text;
}

/**
 * Build a semantic element representation.
 */
function buildSemanticElement(
  el: Element,
  config: PrivacyConfig,
  depth: number,
  maxDepth: number
): SemanticElement | null {
  if (!isElementVisible(el)) {
    return null;
  }

  const inViewport = isInViewport(el);
  const interactive = isInteractive(el);

  // For semantic mode, only include visible + interactive OR container elements
  const isContainer = el.children.length > 0;
  if (!inViewport && !interactive && !isContainer) {
    return null;
  }

  const rect = el.getBoundingClientRect();

  const semanticEl: SemanticElement = {
    selector: generateSelector(el),
    tagName: el.tagName.toLowerCase(),
    isVisible: inViewport,
    isInteractive: interactive,
  };

  // Add text content for leaf nodes or interactive elements
  if (interactive || el.children.length === 0) {
    const text = getTextContent(el, config);
    if (text) {
      semanticEl.text = text;
    }
  }

  // Add relevant attributes
  const attrs: SemanticElement["attributes"] = {};
  if (el.id) attrs.id = el.id;
  if (el.className && typeof el.className === "string") {
    attrs.className = el.className.split(" ").slice(0, 3).join(" ");
  }
  if (el instanceof HTMLAnchorElement && el.href) attrs.href = el.href;
  if (el instanceof HTMLInputElement) {
    attrs.type = el.type;
    attrs.name = el.name;
    attrs.placeholder = el.placeholder;
    attrs.disabled = el.disabled;
  }
  const ariaLabel = el.getAttribute("aria-label");
  if (ariaLabel) attrs.ariaLabel = ariaLabel;
  const role = el.getAttribute("role");
  if (role) attrs.role = role;

  if (Object.keys(attrs).length > 0) {
    semanticEl.attributes = attrs;
  }

  // Add bounding rect for visible elements
  if (inViewport) {
    semanticEl.rect = {
      top: Math.round(rect.top),
      left: Math.round(rect.left),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  }

  // Recursively process children (up to max depth)
  if (depth < maxDepth && el.children.length > 0) {
    const children: SemanticElement[] = [];
    for (const child of Array.from(el.children)) {
      const childSemantic = buildSemanticElement(
        child,
        config,
        depth + 1,
        maxDepth
      );
      if (childSemantic) {
        children.push(childSemantic);
      }
    }
    if (children.length > 0) {
      semanticEl.children = children;
    }
  }

  return semanticEl;
}

/**
 * Create a semantic DOM snapshot.
 * Returns only visible, actionable elements.
 */
export function createSemanticSnapshot(
  config: PrivacyConfig = {}
): DomSnapshot {
  const elements: SemanticElement[] = [];

  // Get all direct children of body
  for (const child of Array.from(document.body.children)) {
    // Skip scripts, styles, hidden elements
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(child.tagName)) {
      continue;
    }

    const semantic = buildSemanticElement(child, config, 0, 6);
    if (semantic) {
      elements.push(semantic);
    }
  }

  return {
    type: "semantic",
    url: window.location.href,
    title: document.title,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollY: window.scrollY,
    },
    timestamp: Date.now(),
    elements,
  };
}

/**
 * Create a full DOM snapshot (for debugging).
 * Returns truncated HTML.
 */
export function createFullSnapshot(config: PrivacyConfig = {}): DomSnapshot {
  // Clone body and mask sensitive content
  const clone = document.body.cloneNode(true) as HTMLElement;

  // Mask sensitive elements in clone
  const allMaskSelectors = [
    ...(config.maskDefaults !== false ? DEFAULT_MASK_SELECTORS : []),
    ...(config.mask || []),
  ];

  for (const selector of allMaskSelectors) {
    try {
      const elements = clone.querySelectorAll(selector);
      elements.forEach((el) => {
        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement
        ) {
          el.value = "[REDACTED]";
        } else {
          el.textContent = "[REDACTED]";
        }
      });
    } catch {
      // Invalid selector
    }
  }

  // Truncate HTML to reasonable size
  let html = clone.innerHTML;
  const maxLength = 50000;
  if (html.length > maxLength) {
    html = html.slice(0, maxLength) + "\n<!-- Truncated -->";
  }

  return {
    type: "full",
    url: window.location.href,
    title: document.title,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollY: window.scrollY,
    },
    timestamp: Date.now(),
    html,
  };
}
