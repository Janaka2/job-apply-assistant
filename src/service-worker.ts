/**
 * Service worker = the single coordinator.
 *
 *  - Opens the side panel when the toolbar icon is clicked.
 *  - Makes ALL local-LLM calls (the only place that touches the network).
 *  - Relays page actions to the content script in the active tab.
 *
 * It never contacts any cloud service. The LLM client itself refuses any
 * non-local endpoint as a hard safety net.
 */

import { chat, pingLlm } from './lib/local-llm-client';
import { getSettings } from './lib/storage';
import type {
  ActiveTabInfo,
  PanelToWorkerMessage,
  Result,
  WorkerToContentMessage,
} from './lib/messaging';

// Open the side panel from the toolbar action.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((e) => console.warn('[JAA] sidePanel setup failed', e?.message));
});

chrome.runtime.onMessage.addListener((message: PanelToWorkerMessage, _sender, sendResponse) => {
  // Returning true keeps the message channel open for the async response.
  handleMessage(message)
    .then(sendResponse)
    .catch((e) =>
      sendResponse({ ok: false, error: e instanceof Error ? e.message : 'Unknown error' }),
    );
  return true;
});

async function handleMessage(message: PanelToWorkerMessage): Promise<Result<unknown>> {
  switch (message.type) {
    case 'PING_LLM': {
      const settings = await getSettings();
      const reachable = await pingLlm(settings.llmEndpoint).catch(() => false);
      return { ok: true, data: { reachable } };
    }

    case 'LLM_CHAT': {
      const settings = await getSettings();
      // Only log the fact of a call, never the content (privacy rule).
      console.debug('[JAA] LLM call → local endpoint');
      const text = await chat({
        endpoint: settings.llmEndpoint,
        model: settings.modelName,
        timeoutMs: settings.timeoutMs,
        system: message.system,
        user: message.user,
        temperature: message.temperature ?? settings.temperature,
      });
      return { ok: true, data: { text } };
    }

    case 'GET_ACTIVE_TAB_INFO': {
      const tab = await getActiveTab();
      const info: ActiveTabInfo = {
        tabId: tab.id ?? -1,
        url: tab.url ?? '',
        title: tab.title ?? '',
      };
      return { ok: true, data: info };
    }

    case 'PAGE_EXTRACT':
      return relayToContent({ type: 'CS_EXTRACT' });

    case 'PAGE_DETECT_FIELDS':
      return relayToContent({ type: 'CS_DETECT_FIELDS' });

    case 'PAGE_FILL_FIELDS':
      return relayToContent({ type: 'CS_FILL_FIELDS', fields: message.fields });

    default:
      return { ok: false, error: 'Unknown message type.' };
  }
}

async function getActiveTab(): Promise<chrome.tabs.Tab> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || tab.id === undefined) {
    throw new Error('No active tab found. Open a job posting tab and try again.');
  }
  return tab;
}

/** Forwards a request to the content script and normalizes errors. */
async function relayToContent(msg: WorkerToContentMessage): Promise<Result<unknown>> {
  const tab = await getActiveTab();
  try {
    const res = await chrome.tabs.sendMessage(tab.id!, msg);
    return res as Result<unknown>;
  } catch {
    return {
      ok: false,
      error:
        'Could not reach the page. Refresh the job posting tab (the content script loads on page load), then try again.',
    };
  }
}
