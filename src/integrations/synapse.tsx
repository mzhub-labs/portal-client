/**
 * Optional React Integration for Portal
 *
 * Only available if @mzhub/react and react are installed.
 * Provides hooks for easy React integration.
 *
 * @example
 * ```tsx
 * import { useAgentPortal } from '@mzhub/portal-client/react';
 *
 * function App() {
 *   const { portal, isConnected, isViewing } = useAgentPortal({
 *     serverUrl: 'wss://your-server.com',
 *   });
 *
 *   return (
 *     <div>
 *       <p>{isConnected ? 'Connected' : 'Disconnected'}</p>
 *       {isViewing && <p>AI is viewing your screen</p>}
 *     </div>
 *   );
 * }
 * ```
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { Portal } from "../core/Portal";
import type {
  PortalConfig,
  ScrollPosition,
  NetworkError,
  PortalAction,
} from "../core/types";
import type { FocusEvent as PortalFocusEvent } from "../core/types";

export interface UseAgentPortalReturn {
  /** The portal instance */
  portal: Portal;
  /** Whether connected to server */
  isConnected: boolean;
  /** Whether AI is actively viewing */
  isViewing: boolean;
  /** Connect to server */
  connect: () => Promise<void>;
  /** Disconnect from server */
  disconnect: () => void;
  /** Current scroll position (if tracking enabled) */
  scrollPosition: ScrollPosition | null;
  /** Last network error (if tracking enabled) */
  lastNetworkError: NetworkError | null;
  /** Last executed action */
  lastAction: PortalAction | null;
}

export interface UseAgentPortalOptions extends PortalConfig {
  /** Enable scroll tracking */
  trackScroll?: boolean;
  /** Enable focus tracking */
  trackFocus?: boolean;
  /** Enable network error tracking */
  trackNetwork?: boolean;
}

/**
 * React hook for using Portal.
 * Automatically handles cleanup on unmount.
 */
export function useAgentPortal(
  options: UseAgentPortalOptions = {}
): UseAgentPortalReturn {
  const portalRef = useRef<Portal | null>(null);

  // Create portal instance only once
  if (!portalRef.current) {
    portalRef.current = new Portal(options);
  }

  const portal = portalRef.current;

  const [isConnected, setIsConnected] = useState(false);
  const [isViewing, setIsViewing] = useState(false);
  const [scrollPosition, setScrollPosition] = useState<ScrollPosition | null>(
    null
  );
  const [lastNetworkError, setLastNetworkError] = useState<NetworkError | null>(
    null
  );
  const [lastAction, setLastAction] = useState<PortalAction | null>(null);

  // Set up event listeners
  useEffect(() => {
    const unsubscribers: Array<() => void> = [];

    unsubscribers.push(portal.on("connected", () => setIsConnected(true)));
    unsubscribers.push(portal.on("disconnected", () => setIsConnected(false)));
    unsubscribers.push(portal.on("viewing", () => setIsViewing(true)));
    unsubscribers.push(portal.on("stopped", () => setIsViewing(false)));
    unsubscribers.push(
      portal.on("actionExecuted", (action) => setLastAction(action))
    );

    // Optional tracking
    if (options.trackScroll) {
      unsubscribers.push(portal.trackScroll((pos) => setScrollPosition(pos)));
    }

    if (options.trackFocus) {
      unsubscribers.push(portal.trackFocus());
    }

    if (options.trackNetwork) {
      unsubscribers.push(
        portal.onNetworkError((err) => setLastNetworkError(err))
      );
    }

    // Cleanup on unmount
    return () => {
      unsubscribers.forEach((unsub) => unsub());
      portal.destroy();
    };
  }, []);

  const connect = useCallback(async () => {
    await portal.connect();
  }, [portal]);

  const disconnect = useCallback(() => {
    portal.disconnect();
  }, [portal]);

  return {
    portal,
    isConnected,
    isViewing,
    connect,
    disconnect,
    scrollPosition,
    lastNetworkError,
    lastAction,
  };
}

/**
 * React context provider for Portal.
 * Allows sharing portal instance across components.
 */
import { createContext, useContext, type ReactNode } from "react";

interface PortalContextValue extends UseAgentPortalReturn {}

const PortalContext = createContext<PortalContextValue | null>(null);

export interface PortalProviderProps {
  children: ReactNode;
  options?: UseAgentPortalOptions;
}

export function PortalProvider({ children, options }: PortalProviderProps) {
  const value = useAgentPortal(options);

  return (
    <PortalContext.Provider value={value}>{children}</PortalContext.Provider>
  );
}

/**
 * Use the portal context.
 * Must be used within a PortalProvider.
 */
export function usePortalContext(): PortalContextValue {
  const context = useContext(PortalContext);
  if (!context) {
    throw new Error(
      "[Portal] usePortalContext must be used within a PortalProvider"
    );
  }
  return context;
}

// Re-export types
export type {
  PortalConfig,
  ScrollPosition,
  NetworkError,
  PortalAction,
  PortalFocusEvent,
};
