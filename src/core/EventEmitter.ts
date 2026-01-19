/**
 * Minimal typed event emitter for Portal events.
 * No external dependencies - works in any browser environment.
 */

import type {
  PortalEventMap,
  ScrollPosition,
  FocusEvent,
  NetworkError,
  PortalAction,
} from "./types";

type EventCallback<T extends keyof PortalEventMap> = (
  ...args: PortalEventMap[T]
) => void;

export class EventEmitter {
  private listeners = new Map<
    keyof PortalEventMap,
    Set<EventCallback<keyof PortalEventMap>>
  >();

  on<T extends keyof PortalEventMap>(
    event: T,
    callback: EventCallback<T>
  ): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    const set = this.listeners.get(event)!;
    set.add(callback as EventCallback<keyof PortalEventMap>);

    // Return unsubscribe function
    return () => {
      set.delete(callback as EventCallback<keyof PortalEventMap>);
    };
  }

  off<T extends keyof PortalEventMap>(
    event: T,
    callback: EventCallback<T>
  ): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(callback as EventCallback<keyof PortalEventMap>);
    }
  }

  emit<T extends keyof PortalEventMap>(
    event: T,
    ...args: PortalEventMap[T]
  ): void {
    const set = this.listeners.get(event);
    if (set) {
      set.forEach((callback) => {
        try {
          callback(...args);
        } catch (err) {
          console.error(`[Portal] Error in event handler for "${event}":`, err);
        }
      });
    }
  }

  removeAllListeners(event?: keyof PortalEventMap): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}
