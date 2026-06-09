# Job Apply Assistant

A **human-controlled** Chrome extension (Manifest V3) that uses a **local LLM** to help
you apply to jobs faster and more accurately — analyze a posting, compare it to your
resume, draft tailored answers, and fill form fields **only after you approve them**.

This is **not** a mass-application bot. It never auto-submits, never mass-applies, never
clicks the final Apply/Submit button, and never sends data to any cloud AI service.

---

## What it does

| Tab | Purpose |
| --- | --- |
| **Profile** | Edit your structured profile + resume text. Save / delete / export / import JSON. |
| **Job** | "Analyze Current Page" — scrapes visible job text (on your click) and structures it via the local LLM. |
| **Match** | Honest match score (Strong / Medium / Weak), matching vs missing skills, selling points, risks, CV keywords. |
| **Answers** | Cover letters, recruiter messages, "why interested / good fit / tell us about yourself", salary/notice/authorization answers, etc. Copy to clipboard. |
| **Fill Form** | Detects visible fields, suggests answers with confidence, you review/edit/select, then "Fill Selected Fields". **Submit stays manual.** |
| **History** | Local log of jobs: title, company, URL, match score, status, notes. |
| **Settings** | Local LLM endpoint/model/timeout, privacy controls, export/import, delete-all. |

---

## Privacy & safety model

- **Only network destination allowed:** `http://127.0.0.1:1234/*` and `http://localhost:1234/*`.
  The LLM client throws if pointed anywhere else (`assertLocalEndpoint`).
- **No cloud AI** (OpenAI / Claude / Gemini / Azure), **no analytics**, **no tracking**.
- All data lives in `chrome.storage.local`. Nothing is uploaded.
- **No auto-submit.** The content script can fill approved fields but has no code path to
  click a submit/apply button.
- Passwords, hidden inputs, and submit buttons are never read or filled.
- Content script is **passive**: it only acts on explicit, user-triggered messages.
- Minimal permissions: `storage`, `activeTab`, `sidePanel`. No `tabs`, no `<all_urls>`
  host permission, no `scripting`.

### LinkedIn / job-board conservative mode
- Reads only visible job info, only after you click.
- Suggests answers in the side panel; copy-to-clipboard available.
- Fills selected fields only after explicit approval.
- Never clicks final Submit/Apply. Final submission is always manual.
- Does not scrape profiles, message recruiters automatically, bypass CAPTCHA, or hide automation.

---

## Prerequisites

1. **Node.js 18+** and npm.
   ```bash
   brew install node        # macOS (Homebrew)
   node -v && npm -v
   ```
2. **A local OpenAI-compatible LLM server** running at `http://127.0.0.1:1234`
   (e.g. [LM Studio](https://lmstudio.ai/) or any server exposing
   `POST /v1/chat/completions`). Default model id: `google/gemma-4-e2b` (change in Settings).
3. **Google Chrome 116+** (Side Panel API).

---

## Build & install

```bash
cd applyTopJobs
npm install
npm run build      # type-checks then builds to dist/
```

Then load it in Chrome:

1. Open `chrome://extensions`.
2. Toggle **Developer mode** (top-right).
3. Click **Load unpacked** and select the generated **`dist/`** folder.
4. Pin the extension and click its toolbar icon to open the **side panel**.

### Dev mode with HMR (optional)
```bash
npm run dev
```
Load the `dist/` folder the same way; Vite + CRXJS provide hot reload for the side panel.
After code changes that touch the content script, **refresh the job page**.

---

## Testing the local LLM connection

1. Start your local server (e.g. LM Studio → load a model → start server on port 1234).
2. Quick sanity check from a terminal:
   ```bash
   curl http://127.0.0.1:1234/v1/models
   curl http://127.0.0.1:1234/v1/chat/completions \
     -H "Content-Type: application/json" \
     -d '{"model":"google/gemma-4-e2b","messages":[{"role":"user","content":"ping"}],"temperature":0.2}'
   ```
3. In the side panel, the dot next to the title turns **green** when the LLM is reachable
   (Settings shows the same status). Red = server not running / wrong endpoint.

---

## How to use it (step by step)

### One-time setup
1. Start your **local LLM server** (e.g. LM Studio → load a model → *Start Server* on port `1234`).
2. Open the side panel (toolbar icon). Check the **dot next to the title**: green = LLM reachable,
   red = not reachable. If red, open **Settings** and confirm the endpoint/model, then start the server.
3. Go to the **Profile** tab. The profile is pre-seeded — review every field, correct anything,
   optionally paste your full resume text at the bottom, and click **Save Profile**.
   *(Optional: click **Export JSON** to keep a backup of your profile + history.)*

### For each job you want to apply to
4. **Open the job posting** in a normal browser tab (LinkedIn, Indeed, a company careers page, etc.).
5. **Job** tab → click **Analyze Current Page**. It reads only the visible text of that tab and uses
   your local LLM to extract title, company, skills, responsibilities, red flags, and a confidence score.
6. **Match** tab → click **Generate Match**. You get an honest Strong/Medium/Weak score, matching vs
   missing skills, your strongest selling points, risk areas, and which CV keywords to emphasize.
   Use this to decide whether the role is worth applying to and how to angle it.
7. **Answers** tab → click **Generate Answers**. You get tailored drafts: professional summary,
   short & long cover letters, a 3-line recruiter message, a LinkedIn note, and ready answers to the
   common questions (why interested, good fit, tell us about yourself, salary, notice, work
   authorization, hybrid/remote, technology experience). Click **Copy** on any block to paste it into
   the application. Click **Save to History** to log this job.
8. **Fill Form** tab (use this while the application form is open in the active tab):
   1. Click **Detect Fields** → lists the visible inputs/textareas/selects on the page.
   2. Click **Suggest Answers** → the LLM proposes an answer + confidence + meaning for each field
      (it uses the job you analyzed in step 5, so analyze the job first).
   3. **Review and edit** every suggested answer. Tick the **checkbox** only on the fields you want filled.
   4. Click **Fill Selected Fields**. The extension types your approved values into those fields.
   5. **You review the whole form on the page and press Submit/Apply yourself.** The extension never
      submits — final submission is always manual and intentional.
9. **History** tab → update the **Status** (Viewed → Interested → Prepared → Applied manually →
   Interview → Rejected → Archived) and add **Notes** as you progress.

> **Golden rule:** the extension drafts and fills; *you* decide and submit. Nothing is sent to any
> cloud service and nothing is auto-submitted.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| **"Manifest file is missing or unreadable"** on load | You selected the project root. In *Load unpacked* select the **`dist/`** subfolder (`applyTopJobs/dist`), not `applyTopJobs`. |
| **Red status dot / "Local LLM is not running"** | Start your local server on `127.0.0.1:1234`; verify the endpoint and model name in **Settings**. Test with the curl commands above. |
| **"Could not reach the page" on Analyze/Detect** | The content script loads on page load. If the job tab was open *before* you installed/reloaded the extension, **refresh the tab** and retry. |
| **Detect Fields finds nothing** | The form may use custom widgets, an iframe, or shadow DOM that heuristics can't see. Fill those fields manually. |
| **Model returns malformed JSON / an error** | Small models occasionally produce bad JSON. Just click the button again; the client tolerates most wrapped/fenced JSON. |
| **Changed the code but nothing updated** | Run `npm run build`, then click the **reload icon** on the extension card in `chrome://extensions`. Refresh the job tab too. |

---

## Project structure

```
applyTopJobs/
├── manifest.config.ts          # MV3 manifest (minimal permissions, local-only hosts)
├── vite.config.ts              # Vite + React + @crxjs/vite-plugin
├── index.html                  # Side panel mount point
├── src/
│   ├── types.ts                # Shared interfaces
│   ├── service-worker.ts       # Coordinator; ONLY place that calls the LLM/network
│   ├── content-script.ts       # Passive: scrape / detect / fill (never submits)
│   ├── lib/
│   │   ├── messaging.ts        # Typed message contracts
│   │   ├── local-llm-client.ts # OpenAI-compatible client; local-only guard + JSON parsing
│   │   ├── prompt-engine.ts    # Strict-JSON prompts (honesty rules baked in)
│   │   └── storage.ts          # chrome.storage.local + seed profile + export/import
│   └── sidepanel/
│       ├── main.tsx, App.tsx, styles.css
│       ├── llm-actions.ts      # Build prompt → ask worker → parse JSON
│       ├── hooks/useStore.ts
│       └── components/*Tab.tsx  # Profile, Job, Match, Answers, Fill, History, Settings
└── README.md
```

---

## Known limitations

- **Extraction quality depends on your local model.** Small models may mis-extract fields or
  return imperfect JSON; the client tolerates fenced/wrapped JSON but very malformed output
  will surface an error — just retry.
- **Field detection is heuristic.** Complex/custom widgets (React-Select, multi-step wizards,
  iframes, shadow DOM) may not be detected or fillable. Always review.
- **Content script loads on page load.** If a job tab was open before the extension was
  installed/reloaded, refresh it before using Analyze/Detect.
- **Single active tab.** Actions target the current active tab only.
- **No PDF resume parsing** built in — paste resume text in the Profile tab.
- The content script matches `https://*/*` so it can read postings on arbitrary job boards;
  it is passive and does nothing until you trigger it. You can narrow `matches` in
  `manifest.config.ts` to specific boards if you prefer an even tighter scope.

---

## Compliance summary (by design)

Does **not**: auto-submit, mass-apply, bypass CAPTCHA, scrape profiles, send automated
recruiter messages, hide automation, misrepresent experience, invent skills/companies/
degrees/achievements, or contact any cloud service. Final application submission is always
performed manually by you.
