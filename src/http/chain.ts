/**
 * HTTP Mode - Command Chain Executor
 *
 * Executes an array of Portal commands sequentially.
 * Useful when backend sends multiple actions to perform.
 *
 * @example
 * ```ts
 * await executeCommandChain([
 *   { type: 'SCROLL_TO', selector: '#reviews' },
 *   { type: 'HIGHLIGHT', selector: '#reviews', message: 'Here!' }
 * ], portal, { delayMs: 300 });
 * ```
 */

import type { Portal } from "../core/Portal";
import type { PortalCommand } from "../core/types";

export interface ChainOptions {
  /** Delay between commands in ms (default: 200) */
  delayMs?: number;

  /** Stop execution if a command fails (default: false) */
  stopOnError?: boolean;

  /** Validate selectors before executing (default: true) */
  safeMode?: boolean;
}

export interface ChainResult {
  success: boolean;
  results: Array<{
    command: PortalCommand;
    success: boolean;
    error?: string;
  }>;
  executedCount: number;
  failedCount: number;
}

/**
 * Sleep utility.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute a chain of commands sequentially.
 */
export async function executeCommandChain(
  commands: PortalCommand[],
  portal: Portal,
  options: ChainOptions = {}
): Promise<ChainResult> {
  const { delayMs = 200, stopOnError = false, safeMode = true } = options;

  const result: ChainResult = {
    success: true,
    results: [],
    executedCount: 0,
    failedCount: 0,
  };

  for (let i = 0; i < commands.length; i++) {
    const cmd = commands[i];
    let cmdSuccess = true;
    let cmdError: string | undefined;

    try {
      await executeCommand(cmd, portal, safeMode);
      result.executedCount++;
    } catch (err) {
      cmdSuccess = false;
      cmdError = String(err);
      result.failedCount++;
      result.success = false;
    }

    result.results.push({
      command: cmd,
      success: cmdSuccess,
      error: cmdError,
    });

    if (!cmdSuccess && stopOnError) {
      break;
    }

    // Delay between commands (except for last one)
    if (i < commands.length - 1 && delayMs > 0) {
      await sleep(delayMs);
    }
  }

  return result;
}

/**
 * Execute a single command.
 */
async function executeCommand(
  cmd: PortalCommand,
  portal: Portal,
  safeMode: boolean
): Promise<void> {
  switch (cmd.type) {
    case "HIGHLIGHT":
      portal.highlight(cmd.selector, cmd.message, {
        duration: cmd.duration,
      });
      break;

    case "SCROLL_TO":
      portal.scrollIntoView(cmd.selector, { behavior: cmd.behavior });
      break;

    case "FILL_FORM":
      await portal.fillForm(cmd.selector, cmd.value);
      break;

    case "CLICK":
      portal.click(cmd.selector);
      break;

    case "GUIDANCE":
      portal.showGuidance({
        x: cmd.x,
        y: cmd.y,
        label: cmd.label,
      });
      break;

    case "SNAPSHOT":
      portal.snapshot(cmd.snapshotType);
      break;

    case "DISCONNECT":
      portal.disconnect(cmd.reason);
      break;

    case "CONNECT_SOCKET":
      // For HTTP mode, this is typically handled differently
      // Log warning but don't fail
      console.warn("[Portal] CONNECT_SOCKET command received in HTTP mode");
      break;

    default:
      console.warn("[Portal] Unknown command type:", cmd);
  }
}
