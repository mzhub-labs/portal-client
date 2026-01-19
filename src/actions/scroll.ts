/**
 * Scroll Actions
 * Smooth scroll to elements.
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
 * Scroll an element into view with smooth animation.
 * @param selector CSS selector for target element
 * @param options Scroll behavior options
 */
export function scrollToElement(
  selector: string,
  options: ScrollIntoViewOptions = {}
): boolean {
  const element = findElement(selector);
  if (!element) {
    console.warn(`[Portal] Element not found for scroll: ${selector}`);
    return false;
  }

  element.scrollIntoView({
    behavior: options.behavior ?? "smooth",
    block: options.block ?? "center",
    inline: options.inline ?? "nearest",
  });

  return true;
}

/**
 * Scroll and briefly highlight the target element.
 * Useful for guiding user attention.
 */
export async function scrollAndHighlight(
  selector: string,
  highlightFn?: (selector: string) => void
): Promise<boolean> {
  const success = scrollToElement(selector);
  if (!success) return false;

  // Wait for scroll to complete
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Highlight if function provided
  if (highlightFn) {
    highlightFn(selector);
  }

  return true;
}
