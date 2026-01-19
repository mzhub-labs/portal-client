/**
 * Type declarations for optional dependencies
 * These modules are optional - only used if the developer installs them.
 */

// @xenova/transformers is optional - only used for local LLM inference
declare module "@xenova/transformers" {
  export function pipeline(
    task: string,
    model: string,
    options?: Record<string, unknown>
  ): Promise<(input: unknown) => Promise<unknown>>;
}
