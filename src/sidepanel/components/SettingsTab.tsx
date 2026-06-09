import { useEffect, useRef, useState } from 'react';
import type { Store } from '../hooks/useStore';
import type { ExtensionSettings } from '../../types';
import { Button, Field } from './common';
import * as storage from '../../lib/storage';

export default function SettingsTab({ store, llmOk }: { store: Store; llmOk: boolean | null }) {
  const { state } = store;
  const [s, setS] = useState<ExtensionSettings>(state.settings);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setS(state.settings), [state.settings]);
  const upd = (patch: Partial<ExtensionSettings>) => setS((prev) => ({ ...prev, ...patch }));

  async function save() {
    await store.saveSettings(s);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  async function exportJson() {
    const bundle = await storage.exportAll();
    download(`job-apply-assistant-${Date.now()}.json`, JSON.stringify(bundle, null, 2));
  }

  async function importJson(file: File) {
    try {
      await storage.importAll(JSON.parse(await file.text()));
      const settings = await storage.getSettings();
      await store.saveSettings(settings);
      await store.refreshHistory();
      setS(settings);
      alert('Data imported.');
    } catch (e) {
      alert('Import failed: ' + (e instanceof Error ? e.message : 'invalid JSON'));
    }
  }

  async function wipe() {
    if (!confirm('Delete ALL stored data (profile, resume, settings, history)? This cannot be undone.')) return;
    await storage.deleteAllData();
    const settings = await storage.getSettings();
    const profile = await storage.getProfile();
    await store.saveSettings(settings);
    await store.saveProfile(profile);
    await store.refreshHistory();
    setS(settings);
    alert('All data deleted.');
  }

  return (
    <div>
      <div className="card">
        <div className="kv">
          <span className="k">Local LLM</span>
          <span className={`badge ${llmOk ? 'good' : 'bad'}`}>
            {llmOk === null ? 'checking…' : llmOk ? 'reachable' : 'not reachable'}
          </span>
        </div>
        <p className="hint">
          Only local endpoints (127.0.0.1 / localhost) are allowed. Cloud AI hosts are
          blocked at the client level.
        </p>
      </div>

      <Field label="LLM endpoint" hint="Must be 127.0.0.1 or localhost.">
        <input className="inp" value={s.llmEndpoint} onChange={(e) => upd({ llmEndpoint: e.target.value })} />
      </Field>
      <Field label="Model name">
        <input className="inp" value={s.modelName} onChange={(e) => upd({ modelName: e.target.value })} />
      </Field>
      <div style={{ display: 'flex', gap: 8 }}>
        <Field label="Timeout (ms)">
          <input className="inp" type="number" value={s.timeoutMs}
            onChange={(e) => upd({ timeoutMs: Number(e.target.value) })} />
        </Field>
        <Field label="Temperature">
          <input className="inp" type="number" step="0.05" min="0" max="1" value={s.temperature}
            onChange={(e) => upd({ temperature: Number(e.target.value) })} />
        </Field>
      </div>

      <div className="checkbox-row">
        <input id="privnote" type="checkbox" checked={s.showPrivacyNote}
          onChange={(e) => upd({ showPrivacyNote: e.target.checked })} />
        <label htmlFor="privnote">Show privacy note at top of panel</label>
      </div>

      <div className="btn-row">
        <Button onClick={save}>{saved ? 'Saved ✓' : 'Save Settings'}</Button>
      </div>

      <div className="section-title">Privacy & data</div>
      <div className="privacy-note">
        All data is stored in chrome.storage.local on this machine. No analytics, no
        tracking, no cloud calls. AI requests go only to your local LLM endpoint.
      </div>
      <div className="btn-row">
        <Button variant="secondary" onClick={exportJson}>Export all data</Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>Import data</Button>
        <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }}
          onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        <Button variant="danger" onClick={wipe}>Delete all data</Button>
      </div>
    </div>
  );
}

function download(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
