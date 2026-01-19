/**
 * Network Interceptor
 * Monitors fetch/XHR requests to detect failures.
 */

import type { NetworkError } from "../core/types";

export type NetworkErrorCallback = (error: NetworkError) => void;

/**
 * Intercept fetch and XMLHttpRequest to detect errors.
 * Returns cleanup function.
 */
export function createNetworkInterceptor(
  callback: NetworkErrorCallback
): () => void {
  // Store original implementations
  const originalFetch = window.fetch;
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  // Intercept fetch
  window.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
        ? input.href
        : input.url;
    const method = init?.method || "GET";

    try {
      const response = await originalFetch.call(this, input, init);

      // Report 4xx/5xx errors
      if (!response.ok) {
        callback({
          url,
          method,
          status: response.status,
          statusText: response.statusText,
        });
      }

      return response;
    } catch (err) {
      // Network failure
      callback({
        url,
        method,
        status: 0,
        statusText: err instanceof Error ? err.message : "Network Error",
      });
      throw err;
    }
  };

  // Intercept XHR
  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null
  ) {
    // Store method and url for later
    (
      this as XMLHttpRequest & { _portalMethod?: string; _portalUrl?: string }
    )._portalMethod = method;
    (this as XMLHttpRequest & { _portalUrl?: string })._portalUrl =
      typeof url === "string" ? url : url.href;

    return originalXHROpen.call(
      this,
      method,
      url,
      async !== false,
      username ?? undefined,
      password ?? undefined
    );
  };

  XMLHttpRequest.prototype.send = function (
    body?: Document | XMLHttpRequestBodyInit | null
  ) {
    const xhr = this as XMLHttpRequest & {
      _portalMethod?: string;
      _portalUrl?: string;
    };

    this.addEventListener("loadend", () => {
      // Report 4xx/5xx errors
      if (this.status >= 400 || this.status === 0) {
        callback({
          url: xhr._portalUrl || "",
          method: xhr._portalMethod || "GET",
          status: this.status,
          statusText: this.statusText || "Error",
        });
      }
    });

    return originalXHRSend.call(this, body);
  };

  // Return cleanup function
  return () => {
    window.fetch = originalFetch;
    XMLHttpRequest.prototype.open = originalXHROpen;
    XMLHttpRequest.prototype.send = originalXHRSend;
  };
}
