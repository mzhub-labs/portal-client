/**
 * Socket.IO Connection Manager
 * Handles WebSocket connection lifecycle.
 */

import type { Socket } from "socket.io-client";
import type { PortalCommand, DomSnapshot, SocketMessage } from "../core/types";
import type { EventEmitter } from "../core/EventEmitter";

export interface SocketConfig {
  serverUrl: string;
  onCommand: (command: PortalCommand) => void;
  eventEmitter: EventEmitter;
  debug?: boolean;
}

export interface SocketManager {
  connect: () => Promise<void>;
  disconnect: (reason?: string) => void;
  isConnected: () => boolean;
  sendSnapshot: (snapshot: DomSnapshot) => void;
  sendEvent: (type: string, payload: unknown) => void;
}

/**
 * Create a socket manager.
 * Note: Requires socket.io-client to be installed.
 */
export function createSocketManager(config: SocketConfig): SocketManager {
  let socket: Socket | null = null;
  let connected = false;

  const log = (...args: unknown[]) => {
    if (config.debug) {
      console.log("[Portal Socket]", ...args);
    }
  };

  const connect = async (): Promise<void> => {
    if (socket?.connected) {
      return;
    }

    // Dynamic import to avoid bundling socket.io-client if not used
    const { io } = await import("socket.io-client");

    return new Promise((resolve, reject) => {
      log("Connecting to", config.serverUrl);

      socket = io(config.serverUrl, {
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        timeout: 10000,
      });

      socket.on("connect", () => {
        log("Connected");
        connected = true;
        config.eventEmitter.emit("connected");
        resolve();
      });

      socket.on("disconnect", (reason) => {
        log("Disconnected:", reason);
        connected = false;
        config.eventEmitter.emit("disconnected", reason);
      });

      socket.on("connect_error", (error) => {
        log("Connection error:", error);
        config.eventEmitter.emit("error", error);
        reject(error);
      });

      // Handle incoming commands from server
      socket.on("portal:command", (message: SocketMessage) => {
        log("Command received:", message);
        try {
          const command = message.payload as PortalCommand;
          config.onCommand(command);
        } catch (err) {
          console.error("[Portal] Error handling command:", err);
        }
      });

      // Handle viewing state changes
      socket.on("portal:viewing", () => {
        log("AI started viewing");
        config.eventEmitter.emit("viewing");
      });

      socket.on("portal:stopped", () => {
        log("AI stopped viewing");
        config.eventEmitter.emit("stopped");
      });

      // Ping/pong for connection health
      socket.on("portal:ping", () => {
        socket?.emit("portal:pong", { timestamp: Date.now() });
      });
    });
  };

  const disconnect = (reason?: string): void => {
    if (socket) {
      log("Disconnecting:", reason || "client request");
      socket.disconnect();
      socket = null;
      connected = false;
    }
  };

  const isConnected = (): boolean => connected;

  const sendSnapshot = (snapshot: DomSnapshot): void => {
    if (!socket?.connected) {
      console.warn("[Portal] Cannot send snapshot: not connected");
      return;
    }

    socket.emit("portal:snapshot", {
      type: "snapshot",
      payload: snapshot,
      timestamp: Date.now(),
    });

    config.eventEmitter.emit("snapshotSent", snapshot.type);
    log("Snapshot sent:", snapshot.type);
  };

  const sendEvent = (type: string, payload: unknown): void => {
    if (!socket?.connected) {
      console.warn("[Portal] Cannot send event: not connected");
      return;
    }

    socket.emit(`portal:${type}`, {
      type,
      payload,
      timestamp: Date.now(),
    });

    log("Event sent:", type);
  };

  return {
    connect,
    disconnect,
    isConnected,
    sendSnapshot,
    sendEvent,
  };
}
