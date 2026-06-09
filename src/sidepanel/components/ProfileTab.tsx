import { useEffect, useRef, useState } from 'react';
import type { Store } from '../hooks/useStore';
import type { UserProfile } from '../../types';
import { Button, Field } from './common';
import * as storage from '../../lib/storage';

/** Join/split helpers for editing string[] in a textarea (one per line). */
const toLines = (arr: string[]) => arr.join('\n');
const fromLines = (s: string) =>
  s.split('\n').map((x) => x.trim()).filter(Boolean);

export default function ProfileTab({ store }: { store: Store }) {
  const { state } = store;
  const [p, setP] = useState<UserProfile>(state.profile);
  const [resume, setResume] = useState(state.resumeText);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setP(state.profile), [state.profile]);
  useEffect(() => setResume(state.resumeText), [state.resumeText]);

  const upd = (patch: Partial<UserProfile>) => setP((prev) => ({ ...prev, ...patch }));
  const updPref = (patch: Partial<UserProfile['preferences']>) =>
    setP((prev) => ({ ...prev, preferences: { ...prev.preferences, ...patch } }));

  async function save() {
    await store.saveProfile(p);
    await store.saveResumeText(resume);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  async function resetSeed() {
    if (!confirm('Reset profile to the built-in seed profile? Your edits will be lost.')) return;
    setP(storage.SEED_PROFILE);
    await store.saveProfile(storage.SEED_PROFILE);
  }

  async function deleteProfile() {
    if (!confirm('Delete saved profile? This reverts to the seed profile.')) return;
    await storage.deleteProfile();
    const fresh = await storage.getProfile();
    setP(fresh);
    await store.saveProfile(fresh);
  }

  async function exportJson() {
    const bundle = await storage.exportAll();
    download(`job-apply-assistant-${Date.now()}.json`, JSON.stringify(bundle, null, 2));
  }

  async function importJson(file: File) {
    try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      await storage.importAll(bundle);
      const [profile, resumeText] = await Promise.all([
        storage.getProfile(),
        storage.getResumeText(),
      ]);
      await store.saveProfile(profile);
      await store.saveResumeText(resumeText);
      await store.refreshHistory();
      setP(profile);
      setResume(resumeText);
      alert('Profile data imported.');
    } catch (e) {
      alert('Import failed: ' + (e instanceof Error ? e.message : 'invalid JSON'));
    }
  }

  return (
    <div>
      <div className="btn-row">
        <Button onClick={save}>{saved ? 'Saved ✓' : 'Save Profile'}</Button>
        <Button variant="secondary" onClick={exportJson}>Export JSON</Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>Import JSON</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          style={{ display: 'none' }}
          onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
        />
      </div>

      <Field label="Name">
        <input className="inp" value={p.name} onChange={(e) => upd({ name: e.target.value })} />
      </Field>
      <Field label="Location">
        <input className="inp" value={p.location} onChange={(e) => upd({ location: e.target.value })} />
      </Field>
      <Field label="Target roles (one per line)">
        <textarea className="inp" value={toLines(p.roleTitles)}
          onChange={(e) => upd({ roleTitles: fromLines(e.target.value) })} />
      </Field>
      <Field label="Work status / nationality">
        <input className="inp" value={p.nationalityWorkStatus}
          onChange={(e) => upd({ nationalityWorkStatus: e.target.value })} />
      </Field>

      <div style={{ display: 'flex', gap: 8 }}>
        <Field label="Availability">
          <input className="inp" value={p.availability} onChange={(e) => upd({ availability: e.target.value })} />
        </Field>
        <Field label="Years experience">
          <input className="inp" type="number" value={p.yearsExperience}
            onChange={(e) => upd({ yearsExperience: Number(e.target.value) })} />
        </Field>
      </div>

      <div className="checkbox-row">
        <input id="oncall" type="checkbox" checked={p.onCall}
          onChange={(e) => upd({ onCall: e.target.checked })} />
        <label htmlFor="oncall">Available for on-call / Pikett</label>
      </div>

      <Field label="Main domain">
        <input className="inp" value={p.mainDomain} onChange={(e) => upd({ mainDomain: e.target.value })} />
      </Field>
      <Field label="Current / recent role">
        <input className="inp" value={p.currentRole} onChange={(e) => upd({ currentRole: e.target.value })} />
      </Field>
      <Field label="Recent companies / projects (one per line)">
        <textarea className="inp" value={toLines(p.recentCompanies)}
          onChange={(e) => upd({ recentCompanies: fromLines(e.target.value) })} />
      </Field>
      <Field label="Key strengths / skills (one per line)">
        <textarea className="inp" style={{ minHeight: 120 }} value={toLines(p.keyStrengths)}
          onChange={(e) => upd({ keyStrengths: fromLines(e.target.value) })} />
      </Field>
      <Field label="Education">
        <input className="inp" value={p.education} onChange={(e) => upd({ education: e.target.value })} />
      </Field>
      <Field label="Certifications (one per line)">
        <textarea className="inp" value={toLines(p.certifications)}
          onChange={(e) => upd({ certifications: fromLines(e.target.value) })} />
      </Field>
      <Field label="Languages (format: Language | Level, one per line)">
        <textarea className="inp"
          value={p.languages.map((l) => `${l.language} | ${l.level}`).join('\n')}
          onChange={(e) =>
            upd({
              languages: fromLines(e.target.value).map((line) => {
                const [language, level] = line.split('|').map((s) => s.trim());
                return { language: language ?? '', level: level ?? '' };
              }),
            })
          } />
      </Field>
      <Field label="Links (format: Label | URL, one per line)">
        <textarea className="inp"
          value={p.links.map((l) => `${l.label} | ${l.url}`).join('\n')}
          onChange={(e) =>
            upd({
              links: fromLines(e.target.value).map((line) => {
                const [label, url] = line.split('|').map((s) => s.trim());
                return { label: label ?? '', url: url ?? '' };
              }),
            })
          } />
      </Field>

      <div className="section-title">Reusable application preferences</div>
      <Field label="Salary expectation">
        <input className="inp" value={p.preferences.salaryExpectation}
          onChange={(e) => updPref({ salaryExpectation: e.target.value })} />
      </Field>
      <Field label="Notice period">
        <input className="inp" value={p.preferences.noticePeriod}
          onChange={(e) => updPref({ noticePeriod: e.target.value })} />
      </Field>
      <Field label="Work authorization answer">
        <textarea className="inp" value={p.preferences.workAuthorization}
          onChange={(e) => updPref({ workAuthorization: e.target.value })} />
      </Field>
      <Field label="Work arrangement (hybrid/remote/on-site)">
        <textarea className="inp" value={p.preferences.workArrangement}
          onChange={(e) => updPref({ workArrangement: e.target.value })} />
      </Field>

      <div className="section-title">Resume text (optional)</div>
      <Field label="Paste full resume text" hint="Used only locally to enrich AI context.">
        <textarea className="inp" style={{ minHeight: 140 }} value={resume}
          onChange={(e) => setResume(e.target.value)} />
      </Field>

      <div className="btn-row">
        <Button onClick={save}>{saved ? 'Saved ✓' : 'Save Profile'}</Button>
        <Button variant="secondary" onClick={resetSeed}>Reset to seed</Button>
        <Button variant="danger" onClick={deleteProfile}>Delete profile</Button>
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
