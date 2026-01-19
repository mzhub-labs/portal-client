/**
 * @mzhub/portal-client
 *
 * AI Agent's Eyes & Hands - Browser-side co-browsing for AI agents.
 *
 * Features:
 * - Semantic DOM snapshots (anti-hallucination)
 * - Visual actions (highlight, scroll, form fill, ghost cursor)
 * - Socket.IO connection to server
 * - Privacy masking (auto-redacts sensitive fields)
 * - Developer overlay (shows when AI is viewing)
 * - Optional local LLM via transformers.js
 *
 * @example
 * ```ts
 * import { Portal } from '@mzhub/portal-client';
 *
 * const portal = new Portal({
 *   serverUrl: 'wss://your-server.com',
 *   overlay: { enabled: true },
 *   privacy: { mask: ['.credit-card'] },
 * });
 *
 * portal.on('connected', () => console.log('Connected!'));
 * await portal.connect();
 *
 * // Create a semantic snapshot (only visible, actionable elements)
 * const snapshot = portal.snapshot('semantic');
 *
 * // Highlight an element
 * portal.highlight('#login-btn', 'Click here to login');
 *
 * // Fill a form with human-like typing
 * await portal.fillForm('#email', 'user@example.com');
 * ```
 */

// ============================================
// Core
// ============================================
export { Portal } from "./core/Portal";
export { EventEmitter } from "./core/EventEmitter";
export type {
  PortalConfig,
  PrivacyConfig,
  OverlayConfig,
  SemanticElement,
  DomSnapshot,
  PortalCommand,
  SocketMessage,
  HighlightOptions,
  GuidanceOptions,
  PortalEventMap,
  ScrollPosition,
  FocusEvent,
  NetworkError,
  PortalAction,
} from "./core/types";

// ============================================
// Perception (DOM Snapshots & Tracking)
// ============================================
export {
  createSemanticSnapshot,
  createFullSnapshot,
} from "./perception/snapshot";
export {
  createScrollTracker,
  createFocusTracker,
  detectVisibleSection,
} from "./perception/tracker";
export { createNetworkInterceptor } from "./perception/network";

// ============================================
// Actions (Visual Interactions)
// ============================================
export {
  highlightElement,
  clearHighlight,
  clearAllHighlights,
} from "./actions/highlight";
export { scrollToElement, scrollAndHighlight } from "./actions/scroll";
export { fillFormField, clickElement } from "./actions/form";
export { showGuidance, clearGuidance } from "./actions/cursor";

// ============================================
// Connection
// ============================================
export {
  createSocketManager,
  type SocketManager,
  type SocketConfig,
} from "./connection/socket";
export {
  showOverlay,
  hideOverlay,
  isOverlayVisible,
} from "./connection/overlay";

// ============================================
// Local LLM (transformers.js)
// ============================================
export {
  isTransformersAvailable,
  loadLocalModel,
  runLocalInference,
  clearLocalModel,
  type LocalInferenceResult,
  type LocalTask,
} from "./local/brain";

// ============================================
// HTTP Mode (Alternative to Socket)
// ============================================
export {
  executeAgentCommands,
  type ExecutorOptions,
  type ExecutorResult,
} from "./http/executor";
export {
  executeCommandChain,
  type ChainOptions,
  type ChainResult,
} from "./http/chain";
export type {
  PortalHttpResponse,
  PortalTextResponse,
  PortalToolRequest,
  PortalCommandResponse,
} from "./core/types";
