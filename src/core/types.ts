/**
 * Portal Configuration Types
 */

export interface PrivacyConfig {
  /** CSS selectors for elements whose content should be masked */
  mask?: string[];
  /** Whether to auto-mask password and credit card fields (default: true) */
  maskDefaults?: boolean;
}

export interface OverlayConfig {
  /** Whether to show overlay when AI is viewing (default: false) */
  enabled?: boolean;
  /** Overlay background color (default: 'rgba(128, 0, 255, 0.08)') */
  color?: string;
  /** Message to display on overlay */
  message?: string;
  /** Position of the message: 'top' | 'bottom' (default: 'bottom') */
  position?: "top" | "bottom";
}

export interface PortalConfig {
  /** WebSocket server URL (required for socket connection) */
  serverUrl?: string;

  /** Whether to connect automatically on init (default: false = lazy/on-demand) */
  autoConnect?: boolean;

  /** Privacy and data masking configuration */
  privacy?: PrivacyConfig;

  /** Developer overlay configuration */
  overlay?: OverlayConfig;

  /**
   * Callback invoked when server requests viewing permission.
   * Developer provides their own UI (modal, toast, etc).
   * Return true to allow, false to deny.
   */
  onPermissionRequest?: (reason: string) => Promise<boolean>;

  /**
   * Debug mode - logs all events to console
   */
  debug?: boolean;
}

/**
 * DOM Snapshot Types
 */
export interface SemanticElement {
  /** CSS selector path to this element */
  selector: string;
  /** HTML tag name */
  tagName: string;
  /** Element text content (truncated, masked if sensitive) */
  text?: string;
  /** Element attributes relevant for interaction */
  attributes?: {
    id?: string;
    className?: string;
    href?: string;
    type?: string;
    name?: string;
    placeholder?: string;
    ariaLabel?: string;
    role?: string;
    disabled?: boolean;
  };
  /** Bounding rect relative to viewport */
  rect?: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
  /** Whether element is currently visible in viewport */
  isVisible: boolean;
  /** Whether element is interactive (clickable, focusable) */
  isInteractive: boolean;
  /** Child elements (semantic tree) */
  children?: SemanticElement[];
}

export interface DomSnapshot {
  /** Snapshot type */
  type: "semantic" | "full";
  /** Page URL */
  url: string;
  /** Page title */
  title: string;
  /** Viewport dimensions */
  viewport: {
    width: number;
    height: number;
    scrollY: number;
  };
  /** Timestamp */
  timestamp: number;
  /** Root elements (for semantic) or full HTML (for full) */
  elements?: SemanticElement[];
  /** Raw HTML (only for 'full' type, and truncated) */
  html?: string;
}

/**
 * Command Types (from server)
 */
export type PortalCommand =
  | { type: "CONNECT_SOCKET"; reason: string }
  | { type: "HIGHLIGHT"; selector: string; message?: string; duration?: number }
  | { type: "SCROLL_TO"; selector: string; behavior?: ScrollBehavior }
  | { type: "FILL_FORM"; selector: string; value: string }
  | { type: "CLICK"; selector: string }
  | { type: "GUIDANCE"; x: number; y: number; label?: string }
  | { type: "SNAPSHOT"; snapshotType: "semantic" | "full" }
  | { type: "DISCONNECT"; reason?: string };

/**
 * Socket Message Types
 */
export interface SocketMessage {
  type: string;
  payload: unknown;
  timestamp: number;
}

/**
 * Highlight Options
 */
export interface HighlightOptions {
  /** Duration in ms before auto-remove (default: 5000, 0 = permanent until next action) */
  duration?: number;
  /** Border color (default: '#8b5cf6' - purple) */
  color?: string;
  /** Whether to pulse/animate (default: true) */
  pulse?: boolean;
}

/**
 * Ghost Cursor Options
 */
export interface GuidanceOptions {
  x: number;
  y: number;
  label?: string;
  /** Duration in ms (default: 3000) */
  duration?: number;
}

/**
 * Scroll Position
 */
export interface ScrollPosition {
  scrollY: number;
  scrollPercent: number;
  viewportHeight: number;
  documentHeight: number;
}

/**
 * Focus Event
 */
export interface FocusEvent {
  selector: string;
  tagName: string;
  type: "click" | "focus" | "blur";
  inputType?: string;
}

/**
 * Network Error
 */
export interface NetworkError {
  url: string;
  method: string;
  status: number;
  statusText: string;
}

/**
 * Portal Action (executed by agent)
 */
export interface PortalAction {
  type: "highlight" | "scroll" | "fill" | "click" | "guidance";
  target?: string;
  data?: Record<string, unknown>;
  timestamp: number;
}

/**
 * Event Map for Portal events
 */
export type PortalEventMap = {
  // Connection events
  connected: [];
  disconnected: [reason: string];
  error: [error: Error];

  // Viewing events (AI is actively viewing DOM)
  viewing: [];
  stopped: [];

  // Permission flow
  permissionRequested: [reason: string];
  permissionGranted: [];
  permissionDenied: [];

  // DOM events
  snapshotSent: [type: "semantic" | "full"];

  // User activity
  scroll: [position: ScrollPosition];
  focus: [event: FocusEvent];
  networkError: [error: NetworkError];

  // Actions executed
  actionExecuted: [action: PortalAction];
};

/**
 * HTTP Mode Response Types
 * Used when communicating via HTTP instead of WebSockets.
 */
export type PortalHttpResponse =
  | PortalTextResponse
  | PortalToolRequest
  | PortalCommandResponse;

export interface PortalTextResponse {
  type: "TEXT";
  text: string;
}

export interface PortalToolRequest {
  type: "TOOL_REQUEST";
  tool: "get_dom" | "get_element";
  reason?: string;
  params?: Record<string, unknown>;
}

export interface PortalCommandResponse {
  type: "COMMANDS";
  commands: PortalCommand[];
  replyText?: string;
}
