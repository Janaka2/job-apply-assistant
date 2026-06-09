/**
 * Content script — PASSIVE by design.
 *
 * It runs on https pages but does NOTHING until it receives an explicit,
 * user-triggered message from the side panel (via the service worker).
 * It only reads VISIBLE content, only fills fields the user approved, and
 * NEVER clicks a submit / apply button. There is no auto-submit path here.
 */

import type {
  DetectedFormField,
  FieldFillInstruction,
  RawPageContent,
} from './types';
import type { FillResult, WorkerToContentMessage } from './lib/messaging';

// Guard against double injection if the script ever loads twice.
const GLOBAL_FLAG = '__jaa_content_loaded__';
if (!(window as unknown as Record<string, boolean>)[GLOBAL_FLAG]) {
  (window as unknown as Record<string, boolean>)[GLOBAL_FLAG] = true;

  chrome.runtime.onMessage.addListener(
    (message: WorkerToContentMessage, _sender, sendResponse) => {
      try {
        switch (message.type) {
          case 'CS_EXTRACT':
            sendResponse({ ok: true, data: extractPage() });
            break;
          case 'CS_DETECT_FIELDS':
            sendResponse({ ok: true, data: detectFields() });
            break;
          case 'CS_FILL_FIELDS':
            sendResponse({ ok: true, data: fillFields(message.fields) });
            break;
          default:
            sendResponse({ ok: false, error: 'Unknown content message.' });
        }
      } catch (e) {
        sendResponse({ ok: false, error: e instanceof Error ? e.message : 'Content error' });
      }
      // Synchronous responses; no need to return true.
    },
  );
}

// ---------------------------------------------------------------------------
// Read visible job content
// ---------------------------------------------------------------------------
function extractPage(): RawPageContent {
  const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
    .map((h) => clean(h.textContent))
    .filter(Boolean)
    .slice(0, 40);

  // Prefer a main/article region; fall back to body.
  const main =
    document.querySelector('main') ??
    document.querySelector('article') ??
    document.querySelector('[role="main"]') ??
    document.body;

  const rawText = clean((main as HTMLElement).innerText).slice(0, 20000);

  return {
    url: location.href,
    pageTitle: document.title,
    headings,
    rawText,
  };
}

// ---------------------------------------------------------------------------
// Detect visible form fields
// ---------------------------------------------------------------------------
let jaaCounter = 0;

function detectFields(): DetectedFormField[] {
  const elements = Array.from(
    document.querySelectorAll<HTMLElement>('input, textarea, select'),
  );
  const fields: DetectedFormField[] = [];

  for (const el of elements) {
    if (!isVisible(el)) continue;

    const type = fieldType(el);
    if (type === null) continue; // hidden / submit / button / password skipped

    const jaaId = ensureJaaId(el);
    const field: DetectedFormField = {
      jaaId,
      label: inferLabel(el),
      fieldType: type,
      placeholder: (el as HTMLInputElement).placeholder || undefined,
      required: (el as HTMLInputElement).required === true,
    };

    if (el instanceof HTMLSelectElement) {
      field.options = Array.from(el.options).map((o) => clean(o.textContent)).filter(Boolean);
    } else if (type === 'radio' || type === 'checkbox') {
      const name = (el as HTMLInputElement).name;
      if (name) {
        field.options = Array.from(
          document.querySelectorAll<HTMLInputElement>(`input[name="${cssEscape(name)}"]`),
        )
          .map((r) => inferLabel(r))
          .filter(Boolean);
      }
    }

    fields.push(field);
  }
  return fields;
}

/** Returns our normalized field type, or null if the element should be skipped. */
function fieldType(el: HTMLElement): DetectedFormField['fieldType'] | null {
  if (el instanceof HTMLTextAreaElement) return 'textarea';
  if (el instanceof HTMLSelectElement) return 'select';
  if (el instanceof HTMLInputElement) {
    const t = (el.type || 'text').toLowerCase();
    if (['hidden', 'submit', 'button', 'image', 'reset', 'file', 'password'].includes(t)) {
      return null; // never touch passwords or buttons
    }
    switch (t) {
      case 'textarea':
        return 'textarea';
      case 'checkbox':
        return 'checkbox';
      case 'radio':
        return 'radio';
      case 'email':
        return 'email';
      case 'tel':
        return 'tel';
      case 'number':
        return 'number';
      case 'url':
        return 'url';
      default:
        return 'text';
    }
  }
  return 'unknown';
}

// ---------------------------------------------------------------------------
// Fill ONLY the approved fields. Never submit.
// ---------------------------------------------------------------------------
function fillFields(instructions: FieldFillInstruction[]): FillResult {
  const filled: string[] = [];
  const skipped: string[] = [];

  for (const ins of instructions) {
    const el = document.querySelector<HTMLElement>(
      `[data-jaa-id="${cssEscape(ins.jaaId)}"]`,
    );
    if (!el) {
      skipped.push(ins.jaaId);
      continue;
    }

    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      const want = /^(true|yes|on|checked|1)$/i.test(ins.value.trim()) ||
        clean(inferLabel(el)).toLowerCase() === ins.value.trim().toLowerCase();
      el.checked = want;
      dispatch(el);
    } else if (el instanceof HTMLSelectElement) {
      const match = Array.from(el.options).find(
        (o) =>
          clean(o.textContent).toLowerCase() === ins.value.trim().toLowerCase() ||
          o.value.toLowerCase() === ins.value.trim().toLowerCase(),
      );
      if (match) {
        el.value = match.value;
        dispatch(el);
      } else {
        skipped.push(ins.jaaId);
        continue;
      }
    } else if (
      el instanceof HTMLInputElement ||
      el instanceof HTMLTextAreaElement
    ) {
      setNativeValue(el, ins.value);
      dispatch(el);
    } else {
      skipped.push(ins.jaaId);
      continue;
    }

    filled.push(ins.jaaId);
  }

  return { filled, skipped };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function ensureJaaId(el: HTMLElement): string {
  const existing = el.getAttribute('data-jaa-id');
  if (existing) return existing;
  const id = `jaa-${Date.now().toString(36)}-${jaaCounter++}`;
  el.setAttribute('data-jaa-id', id);
  return id;
}

function isVisible(el: HTMLElement): boolean {
  if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

/** Best-effort label inference: <label>, aria-label, placeholder, nearby text. */
function inferLabel(el: HTMLElement): string {
  const id = el.getAttribute('id');
  if (id) {
    const lbl = document.querySelector(`label[for="${cssEscape(id)}"]`);
    if (lbl?.textContent) return clean(lbl.textContent);
  }
  const wrapping = el.closest('label');
  if (wrapping?.textContent) return clean(wrapping.textContent);

  const aria = el.getAttribute('aria-label');
  if (aria) return clean(aria);

  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const ref = document.getElementById(labelledBy);
    if (ref?.textContent) return clean(ref.textContent);
  }

  const placeholder = (el as HTMLInputElement).placeholder;
  if (placeholder) return clean(placeholder);

  const name = (el as HTMLInputElement).name;
  if (name) return name;

  // Nearby preceding text as a last resort.
  const prev = el.previousElementSibling;
  if (prev?.textContent) return clean(prev.textContent).slice(0, 80);

  return '(unlabeled field)';
}

function clean(text: string | null): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

/** Sets a value the way React-controlled inputs expect, then fires events. */
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const proto = el instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
}

function dispatch(el: HTMLElement): void {
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Minimal CSS.escape fallback for attribute selectors. */
function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && CSS.escape) return CSS.escape(value);
  return value.replace(/["\\\]]/g, '\\$&');
}
