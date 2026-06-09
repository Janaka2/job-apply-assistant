/**
 * OpenAI-compatible client for a LOCAL LLM only.
 *
 * Hard privacy rule: this module must never be pointed at a non-local host.
 * `assertLocalEndpoint` enforces that the endpoint resolves to localhost/127.0.0.1.
 * If you ever see this throw, that is the safety net doing its job.
 */

export interface LlmChatOptions {
  endpoint: string;
  model: string;
  timeoutMs: number;
  system: string;
  user: string;
  temperature?: number;
}

const ALLOWED_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

/** Throws if the endpoint is anything other than a local host. */
export function assertLocalEndpoint(endpoint: string): void {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error('LLM endpoint is not a valid URL.');
  }
  if (!ALLOWED_HOSTS.has(url.hostname)) {
    throw new Error(
      `Blocked: LLM endpoint must be local (127.0.0.1 or localhost). Got "${url.hostname}".`,
    );
  }
}

/**
 * Calls the local chat completions endpoint and returns the assistant text.
 * Never logs profile/job content (only high-level status), per privacy rules.
 */
export async function chat(opts: LlmChatOptions): Promise<string> {
  assertLocalEndpoint(opts.endpoint);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);

  let response: Response;
  try {
    response = await fetch(opts.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: opts.model,
        temperature: opts.temperature ?? 0.2,
        messages: [
          { role: 'system', content: opts.system },
          { role: 'user', content: opts.user },
        ],
      }),
    });
  } catch (e) {
    clearTimeout(timer);
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error(
        `Local LLM timed out after ${opts.timeoutMs} ms. Is the model loaded and responsive?`,
      );
    }
    // Connection refused / server down.
    throw new Error(
      'Local LLM is not running. Please start your local LLM server (e.g. LM Studio / Ollama) and check the endpoint in Settings.',
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(
      `Local LLM returned HTTP ${response.status}. Check the model name and that the server exposes /v1/chat/completions.`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Local LLM returned a response that was not valid JSON.');
  }

  const content = extractAssistantContent(payload);
  if (content === null) {
    throw new Error('Local LLM response did not contain an assistant message.');
  }
  return content;
}

/** Pulls choices[0].message.content out of an OpenAI-style response. */
function extractAssistantContent(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const message = (choices[0] as { message?: { content?: unknown } }).message;
  const content = message?.content;
  return typeof content === 'string' ? content : null;
}

/**
 * Extracts the first balanced JSON object from a model response.
 * Local models often wrap JSON in prose or ```json fences; this is tolerant.
 */
export function extractJsonObject<T = unknown>(text: string): T {
  const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();

  const start = cleaned.indexOf('{');
  if (start === -1) {
    throw new Error('Model did not return any JSON object.');
  }

  // Walk forward to find the matching closing brace, respecting strings.
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const candidate = cleaned.slice(start, i + 1);
        try {
          return JSON.parse(candidate) as T;
        } catch {
          throw new Error('Model returned malformed JSON that could not be parsed.');
        }
      }
    }
  }
  throw new Error('Model returned an incomplete JSON object.');
}

/** Lightweight reachability check used by Settings / status badge. */
export async function pingLlm(endpoint: string, timeoutMs = 4000): Promise<boolean> {
  assertLocalEndpoint(endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Most OpenAI-compatible local servers expose /v1/models.
    const base = endpoint.replace(/\/v1\/.*$/, '/v1');
    const res = await fetch(`${base}/models`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
