/**
 * Safe Form Filling
 * Mimics human typing to avoid anti-bot triggers and ensure validation fires.
 */

/**
 * Find element by selector safely.
 */
function findElement(selector: string): Element | null {
  try {
    return document.querySelector(selector);
  } catch {
    console.warn(`[Portal] Invalid selector: ${selector}`);
    return null;
  }
}

/**
 * Create and dispatch an event.
 */
function dispatchEvent(
  element: Element,
  eventType: string,
  options: EventInit = {}
): void {
  const event = new Event(eventType, {
    bubbles: true,
    cancelable: true,
    ...options,
  });
  element.dispatchEvent(event);
}

/**
 * Create and dispatch an input event.
 */
function dispatchInputEvent(element: Element): void {
  const event = new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    inputType: "insertText",
  });
  element.dispatchEvent(event);
}

/**
 * Sleep for a random duration (natural typing feel).
 */
function sleep(min: number, max: number): Promise<void> {
  const ms = Math.floor(Math.random() * (max - min)) + min;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface FillFormOptions {
  /** Delay between keystrokes in ms (default: 30-80) */
  typeDelay?: { min: number; max: number };
  /** Whether to clear existing value first (default: true) */
  clear?: boolean;
  /** Whether to trigger blur after filling (default: true) */
  blur?: boolean;
}

/**
 * Fill a form field with human-like typing.
 * This triggers all necessary events (focus, input, change) to ensure
 * React/Angular/Vue validation works properly.
 */
export async function fillFormField(
  selector: string,
  value: string,
  options: FillFormOptions = {}
): Promise<boolean> {
  const element = findElement(selector);
  if (!element) {
    console.warn(`[Portal] Element not found for form fill: ${selector}`);
    return false;
  }

  // Must be an input or textarea
  if (
    !(element instanceof HTMLInputElement) &&
    !(element instanceof HTMLTextAreaElement)
  ) {
    console.warn(`[Portal] Element is not a form field: ${selector}`);
    return false;
  }

  // Check if disabled
  if (element.disabled || element.readOnly) {
    console.warn(`[Portal] Element is disabled or read-only: ${selector}`);
    return false;
  }

  const typeDelay = options.typeDelay ?? { min: 30, max: 80 };
  const shouldClear = options.clear !== false;
  const shouldBlur = options.blur !== false;

  // Focus the element
  element.focus();
  dispatchEvent(element, "focus");

  // Clear existing value if requested
  if (shouldClear && element.value) {
    element.value = "";
    dispatchInputEvent(element);
    dispatchEvent(element, "change");
    await sleep(50, 100);
  }

  // Type each character with delay
  for (let i = 0; i < value.length; i++) {
    const char = value[i];

    // Dispatch keydown
    element.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: char,
        bubbles: true,
        cancelable: true,
      })
    );

    // Add character to value
    element.value += char;

    // Dispatch input event
    dispatchInputEvent(element);

    // Dispatch keyup
    element.dispatchEvent(
      new KeyboardEvent("keyup", {
        key: char,
        bubbles: true,
        cancelable: true,
      })
    );

    // Random delay between keystrokes
    await sleep(typeDelay.min, typeDelay.max);
  }

  // Dispatch change event
  dispatchEvent(element, "change");

  // Blur if requested
  if (shouldBlur) {
    await sleep(100, 200);
    element.blur();
    dispatchEvent(element, "blur");
  }

  return true;
}

/**
 * Click an element safely.
 * Ensures element is visible and not covered.
 */
export function clickElement(selector: string): boolean {
  const element = findElement(selector);
  if (!element) {
    console.warn(`[Portal] Element not found for click: ${selector}`);
    return false;
  }

  // Check if element is visible
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    console.warn(`[Portal] Element has no dimensions: ${selector}`);
    return false;
  }

  // Check if element is covered by another element
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const topElement = document.elementFromPoint(centerX, centerY);

  if (topElement && !element.contains(topElement) && topElement !== element) {
    console.warn(`[Portal] Element is covered by another element: ${selector}`);
    return false;
  }

  // Dispatch click event
  element.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: centerX,
      clientY: centerY,
    })
  );

  // Also call click() for links and buttons
  if (element instanceof HTMLElement) {
    element.click();
  }

  return true;
}
