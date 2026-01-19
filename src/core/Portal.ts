/**
 * Portal - Main class orchestrating all AI co-browsing features.
 *
 * @example
 * ```ts
 * const portal = new Portal({
 *   serverUrl: 'wss://your-server.com',
 *   overlay: { enabled: true },
 *   onPermissionRequest: async (reason) => confirm(reason),
 * });
 *
 * portal.on('connected', () => console.log('Connected!'));
 * portal.on('viewing', () => console.log('AI is viewing'));
 * ```
 */

import { EventEmitter } from "./EventEmitter";
import type {
  PortalConfig,
  PortalCommand,
  DomSnapshot,
  HighlightOptions,
  GuidanceOptions,
  FocusEvent as PortalFocusEvent,
  ScrollPosition,
  NetworkError,
  PortalEventMap,
} from "./types";

// Perception
import {
  createSemanticSnapshot,
  createFullSnapshot,
} from "../perception/snapshot";
import { createScrollTracker, createFocusTracker } from "../perception/tracker";
import { createNetworkInterceptor } from "../perception/network";

// Actions
import {
  highlightElement,
  clearHighlight,
  clearAllHighlights,
} from "../actions/highlight";
import { scrollToElement } from "../actions/scroll";
import { fillFormField, clickElement } from "../actions/form";
import { showGuidance, clearGuidance } from "../actions/cursor";

// Connection
import { createSocketManager, type SocketManager } from "../connection/socket";
import {
  showOverlay,
  hideOverlay,
  isOverlayVisible,
} from "../connection/overlay";

// Local
import {
  runLocalInference,
  isTransformersAvailable,
  type LocalTask,
} from "../local/brain";

export class Portal {
  private config: PortalConfig;
  private emitter: EventEmitter;
  private socket: SocketManager | null = null;
  private cleanupFns: Array<() => void> = [];
  private isViewing = false;

  constructor(config: PortalConfig = {}) {
    this.config = {
      autoConnect: false,
      privacy: {
        maskDefaults: true,
        ...config.privacy,
      },
      overlay: {
        enabled: false,
        ...config.overlay,
      },
      debug: false,
      ...config,
    };

    this.emitter = new EventEmitter();

    // Auto-connect if configured
    if (this.config.autoConnect && this.config.serverUrl) {
      this.connect();
    }

    this.log("Portal initialized", this.config);
  }

  private log(...args: unknown[]): void {
    if (this.config.debug) {
      console.log("[Portal]", ...args);
    }
  }

  // ========================================
  // Event Subscription
  // ========================================

  /**
   * Subscribe to a portal event.
   */
  on<T extends keyof PortalEventMap>(
    event: T,
    callback: (...args: PortalEventMap[T]) => void
  ): () => void {
    return this.emitter.on(event, callback);
  }

  /**
   * Unsubscribe from a portal event.
   */
  off<T extends keyof PortalEventMap>(
    event: T,
    callback: (...args: PortalEventMap[T]) => void
  ): void {
    this.emitter.off(event, callback);
  }

  // ========================================
  // Connection Management
  // ========================================

  /**
   * Connect to the server via WebSocket.
   */
  async connect(): Promise<void> {
    if (!this.config.serverUrl) {
      throw new Error("[Portal] serverUrl is required for connection");
    }

    if (this.socket?.isConnected()) {
      this.log("Already connected");
      return;
    }

    this.socket = createSocketManager({
      serverUrl: this.config.serverUrl,
      onCommand: (cmd) => this.handleCommand(cmd),
      eventEmitter: this.emitter,
      debug: this.config.debug,
    });

    // Set up viewing state handlers
    this.emitter.on("viewing", () => {
      this.isViewing = true;
      if (this.config.overlay?.enabled) {
        showOverlay(this.config.overlay);
      }
    });

    this.emitter.on("stopped", () => {
      this.isViewing = false;
      hideOverlay();
    });

    await this.socket.connect();
  }

  /**
   * Request permission and then connect.
   * Uses the onPermissionRequest callback from config.
   */
  async connectOnDemand(reason: string): Promise<boolean> {
    if (!this.config.onPermissionRequest) {
      this.log("No permission callback, auto-approving");
      await this.connect();
      return true;
    }

    this.emitter.emit("permissionRequested", reason);

    try {
      const granted = await this.config.onPermissionRequest(reason);

      if (granted) {
        this.emitter.emit("permissionGranted");
        await this.connect();
        return true;
      } else {
        this.emitter.emit("permissionDenied");
        return false;
      }
    } catch (err) {
      this.emitter.emit("permissionDenied");
      return false;
    }
  }

  /**
   * Disconnect from the server.
   */
  disconnect(reason?: string): void {
    this.socket?.disconnect(reason);
    this.isViewing = false;
    hideOverlay();
  }

  /**
   * Check if currently connected.
   */
  isConnected(): boolean {
    return this.socket?.isConnected() ?? false;
  }

  /**
   * Check if AI is currently viewing.
   */
  isAIViewing(): boolean {
    return this.isViewing;
  }

  // ========================================
  // Snapshots (Perception)
  // ========================================

  /**
   * Create a DOM snapshot.
   * @param type 'semantic' for filtered, 'full' for complete HTML
   */
  snapshot(type: "semantic" | "full" = "semantic"): DomSnapshot {
    const snapshot =
      type === "semantic"
        ? createSemanticSnapshot(this.config.privacy)
        : createFullSnapshot(this.config.privacy);

    // Auto-send to server if connected
    if (this.socket?.isConnected()) {
      this.socket.sendSnapshot(snapshot);
    }

    return snapshot;
  }

  // ========================================
  // Tracking (Perception)
  // ========================================

  /**
   * Start tracking scroll position.
   * @returns Cleanup function
   */
  trackScroll(callback?: (pos: ScrollPosition) => void): () => void {
    const cleanup = createScrollTracker((pos) => {
      this.emitter.emit("scroll", pos);
      callback?.(pos);

      // Send to server if connected
      if (this.socket?.isConnected()) {
        this.socket.sendEvent("scroll", pos);
      }
    });

    this.cleanupFns.push(cleanup);
    return cleanup;
  }

  /**
   * Start tracking focus/click events.
   * @returns Cleanup function
   */
  trackFocus(callback?: (event: PortalFocusEvent) => void): () => void {
    const cleanup = createFocusTracker((event) => {
      this.emitter.emit("focus", event);
      callback?.(event);

      // Send to server if connected
      if (this.socket?.isConnected()) {
        this.socket.sendEvent("focus", event);
      }
    });

    this.cleanupFns.push(cleanup);
    return cleanup;
  }

  /**
   * Start listening for network errors.
   * @returns Cleanup function
   */
  onNetworkError(callback?: (error: NetworkError) => void): () => void {
    const cleanup = createNetworkInterceptor((error) => {
      this.emitter.emit("networkError", error);
      callback?.(error);

      // Send to server if connected
      if (this.socket?.isConnected()) {
        this.socket.sendEvent("networkError", error);
      }
    });

    this.cleanupFns.push(cleanup);
    return cleanup;
  }

  // ========================================
  // Actions
  // ========================================

  /**
   * Highlight an element with visual indicator.
   */
  highlight(
    selector: string,
    message?: string,
    options?: HighlightOptions
  ): (() => void) | null {
    return highlightElement(selector, message, options);
  }

  /**
   * Clear highlight from a specific selector.
   */
  clearHighlight(selector: string): void {
    clearHighlight(selector);
  }

  /**
   * Clear all active highlights.
   */
  clearAllHighlights(): void {
    clearAllHighlights();
  }

  /**
   * Scroll an element into view.
   */
  scrollIntoView(selector: string, options?: ScrollIntoViewOptions): boolean {
    return scrollToElement(selector, options);
  }

  /**
   * Fill a form field with human-like typing.
   */
  async fillForm(selector: string, value: string): Promise<boolean> {
    return fillFormField(selector, value);
  }

  /**
   * Click an element.
   */
  click(selector: string): boolean {
    return clickElement(selector);
  }

  /**
   * Show a ghost cursor/guidance at coordinates.
   */
  showGuidance(options: GuidanceOptions): () => void {
    return showGuidance(options);
  }

  /**
   * Clear active guidance.
   */
  clearGuidance(): void {
    clearGuidance();
  }

  // ========================================
  // Overlay
  // ========================================

  /**
   * Manually show the viewing overlay.
   */
  showOverlay(): void {
    showOverlay(this.config.overlay);
  }

  /**
   * Manually hide the viewing overlay.
   */
  hideOverlay(): void {
    hideOverlay();
  }

  /**
   * Check if overlay is visible.
   */
  isOverlayVisible(): boolean {
    return isOverlayVisible();
  }

  // ========================================
  // Local LLM (transformers.js)
  // ========================================

  /**
   * Check if local inference is available.
   */
  async isLocalAvailable(): Promise<boolean> {
    return isTransformersAvailable();
  }

  /**
   * Run local inference using transformers.js.
   * Requires @xenova/transformers to be installed.
   */
  async runLocal(
    task: LocalTask,
    input: string | { question: string; context: string },
    model?: string
  ) {
    return runLocalInference(task, input, model);
  }

  // ========================================
  // Command Handling (from server)
  // ========================================

  private handleCommand(command: PortalCommand): void {
    this.log("Handling command:", command);

    switch (command.type) {
      case "CONNECT_SOCKET":
        // Server is requesting connection - use on-demand flow
        this.connectOnDemand(command.reason);
        break;

      case "HIGHLIGHT":
        this.highlight(command.selector, command.message, {
          duration: command.duration,
        });
        this.emitAction("highlight", command.selector);
        break;

      case "SCROLL_TO":
        this.scrollIntoView(command.selector, { behavior: command.behavior });
        this.emitAction("scroll", command.selector);
        break;

      case "FILL_FORM":
        this.fillForm(command.selector, command.value);
        this.emitAction("fill", command.selector);
        break;

      case "CLICK":
        this.click(command.selector);
        this.emitAction("click", command.selector);
        break;

      case "GUIDANCE":
        this.showGuidance({
          x: command.x,
          y: command.y,
          label: command.label,
        });
        this.emitAction("guidance");
        break;

      case "SNAPSHOT":
        this.snapshot(command.snapshotType);
        break;

      case "DISCONNECT":
        this.disconnect(command.reason);
        break;

      default:
        this.log("Unknown command:", command);
    }
  }

  private emitAction(type: string, target?: string): void {
    this.emitter.emit("actionExecuted", {
      type: type as "highlight" | "scroll" | "fill" | "click" | "guidance",
      target,
      timestamp: Date.now(),
    });
  }

  // ========================================
  // Cleanup
  // ========================================

  /**
   * Destroy the portal instance and clean up all resources.
   */
  destroy(): void {
    this.disconnect("destroy");
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];
    this.emitter.removeAllListeners();
    clearAllHighlights();
    clearGuidance();
    hideOverlay();
    this.log("Portal destroyed");
  }
}
