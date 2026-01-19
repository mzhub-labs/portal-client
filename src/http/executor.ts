
import type { Portal } from "../core/Portal";
import type {
  PortalCommand,
  PortalAction,
  DomSnapshot,
  PortalHttpResponse,
} from "../core/types";
import { executeCommandChain } from "./chain";

export interface ExecutorOptions {
  /** Portal instance for executing actions */
  portal?: Portal;

  /** Maximum tool request loops before stopping (default: 3) */
  maxRetries?: number;

  /** Callback when a tool is being executed */
  onToolExecute?: (toolName: string) => void;

  /** Callback to provide DOM snapshot when backend requests it */
  onDomRequest?: () => DomSnapshot | Promise<DomSnapshot>;

  /** Callback to send data back to backend (for tool loops) */
  onSendToolResult?: (data: unknown) => Promise<unknown>;

  /** Extra validation before executing commands (default: true) */
  safeMode?: boolean;
}

export interface ExecutorResult {
  /** Final text reply to show user (if any) */
  text?: string;

  /** List of actions that were executed */
  executed: PortalAction[];

  /** How many tool request loops occurred */
  loopCount: number;

  /** Whether execution completed successfully */
  success: boolean;

  /** Error message if failed */
  error?: string;
}

/**
 * Check if response is a Portal HTTP response format.
 */
function isPortalResponse(data: unknown): data is PortalHttpResponse {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    obj.type === "TEXT" ||
    obj.type === "TOOL_REQUEST" ||
    obj.type === "COMMANDS"
  );
}

/**
 * Execute agent commands from an HTTP response.
 *
 * Handles three response types:
 * - TEXT: Just a text reply, no actions needed
 * - TOOL_REQUEST: Backend needs data (e.g., DOM snapshot)
 * - COMMANDS: Execute visual actions on the page
 */
export async function executeAgentCommands(
  response: unknown,
  options: ExecutorOptions = {}
): Promise<ExecutorResult> {
  const {
    portal,
    maxRetries = 3,
    onToolExecute,
    onDomRequest,
    onSendToolResult,
    safeMode = true,
  } = options;

  const result: ExecutorResult = {
    executed: [],
    loopCount: 0,
    success: true,
  };

  let currentResponse = response;

  // Tool request loop (with protection)
  while (result.loopCount < maxRetries) {
    // Not a Portal response - treat as plain text or pass through
    if (!isPortalResponse(currentResponse)) {
      // Try to extract text from common response formats
      if (typeof currentResponse === "string") {
        result.text = currentResponse;
      } else if (
        typeof currentResponse === "object" &&
        currentResponse !== null
      ) {
        const obj = currentResponse as Record<string, unknown>;
        if (typeof obj.text === "string") {
          result.text = obj.text;
        } else if (typeof obj.message === "string") {
          result.text = obj.message;
        } else if (typeof obj.content === "string") {
          result.text = obj.content;
        }
      }
      break;
    }

    // Handle TEXT response
    if (currentResponse.type === "TEXT") {
      result.text = currentResponse.text;
      break;
    }

    // Handle TOOL_REQUEST response
    if (currentResponse.type === "TOOL_REQUEST") {
      result.loopCount++;

      if (currentResponse.tool === "get_dom") {
        onToolExecute?.("get_dom");

        if (!onDomRequest) {
          result.success = false;
          result.error =
            "Backend requested DOM but no onDomRequest handler provided";
          break;
        }

        if (!onSendToolResult) {
          result.success = false;
          result.error =
            "Backend requested DOM but no onSendToolResult handler provided";
          break;
        }

        try {
          const snapshot = await onDomRequest();
          const nextResponse = await onSendToolResult({
            role: "tool_output",
            tool: "get_dom",
            content: snapshot,
          });
          currentResponse = nextResponse;
          continue;
        } catch (err) {
          result.success = false;
          result.error = `Failed to handle DOM request: ${err}`;
          break;
        }
      }

      // Unknown tool request
      result.success = false;
      result.error = `Unknown tool requested: ${currentResponse.tool}`;
      break;
    }

    // Handle COMMANDS response
    if (currentResponse.type === "COMMANDS") {
      const commands = currentResponse.commands;

      if (!portal) {
        result.success = false;
        result.error = "Commands received but no Portal instance provided";
        break;
      }

      if (!Array.isArray(commands) || commands.length === 0) {
        result.text = currentResponse.replyText;
        break;
      }

      onToolExecute?.("execute_commands");

      try {
        const chainResult = await executeCommandChain(commands, portal, {
          safeMode,
        });

        // Record executed actions
        for (const cmd of commands) {
          result.executed.push({
            type: mapCommandToActionType(cmd.type),
            target: "selector" in cmd ? cmd.selector : undefined,
            timestamp: Date.now(),
          });
        }

        if (!chainResult.success) {
          result.success = false;
          result.error = "Some commands failed to execute";
        }
      } catch (err) {
        result.success = false;
        result.error = `Command execution failed: ${err}`;
      }

      result.text = currentResponse.replyText;
      break;
    }
  }

  // Loop protection triggered
  if (result.loopCount >= maxRetries) {
    result.success = false;
    result.error = `Max retries (${maxRetries}) exceeded - possible infinite loop`;
  }

  return result;
}

/**
 * Map command type to action type for tracking.
 */
function mapCommandToActionType(
  cmdType: string
): "highlight" | "scroll" | "fill" | "click" | "guidance" {
  switch (cmdType) {
    case "HIGHLIGHT":
      return "highlight";
    case "SCROLL_TO":
      return "scroll";
    case "FILL_FORM":
      return "fill";
    case "CLICK":
      return "click";
    case "GUIDANCE":
      return "guidance";
    default:
      return "highlight";
  }
}
