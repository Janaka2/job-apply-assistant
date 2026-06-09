/**
 * Typed message contracts used across the extension.
 *
 * Routing:
 *  - Side panel -> Service worker: LLM calls + "do something on the page".
 *  - Service worker -> Content script: page scrape / detect / fill.
 *
 * The service worker is the single coordinator (see service-worker.ts).
 */

import type {
  DetectedFormField,
  FieldFillInstruction,
  RawPageContent,
} from '../types';

/** Messages the side panel sends to the service worker. */
export type PanelToWorkerMessage =
  | { type: 'LLM_CHAT'; system: string; user: string; temperature?: number }
  | { type: 'PING_LLM' }
  | { type: 'PAGE_EXTRACT' }
  | { type: 'PAGE_DETECT_FIELDS' }
  | { type: 'PAGE_FILL_FIELDS'; fields: FieldFillInstruction[] }
  | { type: 'GET_ACTIVE_TAB_INFO' };

/** Messages the service worker sends to the content script. */
export type WorkerToContentMessage =
  | { type: 'CS_EXTRACT' }
  | { type: 'CS_DETECT_FIELDS' }
  | { type: 'CS_FILL_FIELDS'; fields: FieldFillInstruction[] };

/** Generic result envelope so the panel always gets {ok,...}. */
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface ActiveTabInfo {
  tabId: number;
  url: string;
  title: string;
}

export interface FillResult {
  filled: string[]; // jaaIds successfully written
  skipped: string[]; // jaaIds not found
}

/** Strongly-typed wrapper around chrome.runtime.sendMessage. */
export async function sendToWorker<T>(
  message: PanelToWorkerMessage,
): Promise<Result<T>> {
  try {
    const res = (await chrome.runtime.sendMessage(message)) as Result<T>;
    if (!res) {
      return { ok: false, error: 'No response from background service worker.' };
    }
    return res;
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try {
    return JSON.stringify(e);
  } catch {
    return 'Unknown error';
  }
}

export type ContentResponse =
  | { ok: true; data: RawPageContent }
  | { ok: true; data: DetectedFormField[] }
  | { ok: true; data: FillResult }
  | { ok: false; error: string };
