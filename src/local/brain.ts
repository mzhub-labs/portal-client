/**
 * Local LLM Bridge
 * Optional integration with transformers.js for in-browser inference.
 */

export interface LocalInferenceResult {
  label?: string;
  score?: number;
  text?: string;
  raw?: unknown;
}

export type LocalTask =
  | "text-classification"
  | "sentiment-analysis"
  | "text-generation"
  | "fill-mask"
  | "question-answering"
  | "summarization";

let pipeline: unknown = null;
let currentModel: string | null = null;

/**
 * Check if transformers.js is available.
 */
export async function isTransformersAvailable(): Promise<boolean> {
  try {
    await import("@xenova/transformers");
    return true;
  } catch {
    return false;
  }
}

/**
 * Load a local model for inference.
 * Requires @xenova/transformers to be installed.
 */
export async function loadLocalModel(
  task: LocalTask,
  model?: string
): Promise<void> {
  const { pipeline: createPipeline } = await import("@xenova/transformers");

  // Default models for each task
  const defaultModels: Record<LocalTask, string> = {
    "text-classification":
      "Xenova/distilbert-base-uncased-finetuned-sst-2-english",
    "sentiment-analysis":
      "Xenova/distilbert-base-uncased-finetuned-sst-2-english",
    "text-generation": "Xenova/distilgpt2",
    "fill-mask": "Xenova/bert-base-uncased",
    "question-answering": "Xenova/distilbert-base-cased-distilled-squad",
    summarization: "Xenova/distilbart-cnn-6-6",
  };

  const modelId = model || defaultModels[task];

  // Avoid reloading same model
  if (pipeline && currentModel === modelId) {
    return;
  }

  console.log(`[Portal Local] Loading model: ${modelId}`);
  pipeline = await createPipeline(task, modelId);
  currentModel = modelId;
  console.log(`[Portal Local] Model loaded: ${modelId}`);
}

/**
 * Run local inference.
 */
export async function runLocalInference(
  task: LocalTask,
  input: string | { question: string; context: string },
  model?: string
): Promise<LocalInferenceResult> {
  // Load model if not already loaded
  if (!pipeline || (model && currentModel !== model)) {
    await loadLocalModel(task, model);
  }

  if (!pipeline || typeof pipeline !== "function") {
    throw new Error("[Portal Local] Pipeline not initialized");
  }

  const result = await (pipeline as (input: unknown) => Promise<unknown>)(
    input
  );

  // Normalize result format
  if (Array.isArray(result)) {
    const first = result[0];
    if (typeof first === "object" && first !== null) {
      return first as LocalInferenceResult;
    }
    return { raw: result };
  }

  if (typeof result === "object" && result !== null) {
    return result as LocalInferenceResult;
  }

  return { raw: result };
}

/**
 * Clear the loaded model to free memory.
 */
export function clearLocalModel(): void {
  pipeline = null;
  currentModel = null;
}
