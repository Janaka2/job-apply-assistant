import { defineManifest } from '@crxjs/vite-plugin';

/**
 * Manifest V3 with deliberately minimal permissions.
 *
 * - host_permissions: ONLY the local LLM. This is the only network destination
 *   the extension is allowed to reach. There is no permission for any cloud host.
 * - content_scripts match https pages so the assistant can read a job posting the
 *   user is actively viewing, but the script is PASSIVE: it does nothing until it
 *   receives an explicit, user-triggered message from the side panel.
 * - No "tabs", no "<all_urls>" host permission, no "scripting".
 */
export default defineManifest({
  manifest_version: 3,
  name: 'Job Apply Assistant',
  version: '0.1.0',
  description:
    'Local-LLM job application assistant. Analyzes postings, matches your resume, drafts answers, and fills forms only after you approve. No cloud AI, no auto-submit.',
  minimum_chrome_version: '116',
  permissions: ['storage', 'activeTab', 'sidePanel'],
  host_permissions: ['http://127.0.0.1:1234/*', 'http://localhost:1234/*'],
  background: {
    service_worker: 'src/service-worker.ts',
    type: 'module',
  },
  action: {
    default_title: 'Open Job Apply Assistant',
  },
  side_panel: {
    default_path: 'index.html',
  },
  content_scripts: [
    {
      matches: ['https://*/*'],
      js: ['src/content-script.ts'],
      run_at: 'document_idle',
    },
  ],
});
