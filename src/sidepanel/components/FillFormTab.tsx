import { useMemo, useState } from 'react';
import type { Store } from '../hooks/useStore';
import type { DetectedFormField, FieldFillInstruction } from '../../types';
import { sendToWorker } from '../../lib/messaging';
import type { FillResult } from '../../lib/messaging';
import { suggestFieldAnswers } from '../llm-actions';
import { Button, ErrorBanner } from './common';

interface Row {
  field: DetectedFormField;
  meaning: string;
  answer: string;
  confidence: number;
  requiresReview: boolean;
  selected: boolean;
}

export default function FillFormTab({ store }: { store: Store }) {
  const { state } = store;
  const [rows, setRows] = useState<Row[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [filling, setFilling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fillMsg, setFillMsg] = useState<string | null>(null);

  async function detect() {
    setError(null);
    setFillMsg(null);
    setDetecting(true);
    try {
      const res = await sendToWorker<DetectedFormField[]>({ type: 'PAGE_DETECT_FIELDS' });
      if (!res.ok) throw new Error(res.error);
      setRows(
        res.data.map((field) => ({
          field,
          meaning: '',
          answer: '',
          confidence: 0,
          requiresReview: true,
          selected: false,
        })),
      );
      if (res.data.length === 0) setError('No visible form fields detected on this page.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Detection failed.');
    } finally {
      setDetecting(false);
    }
  }

  async function suggest() {
    if (!state.job) {
      setError('Analyze a job first (Job tab) so answers can be tailored.');
      return;
    }
    if (rows.length === 0) return;
    setError(null);
    setSuggesting(true);
    try {
      const suggestions = await suggestFieldAnswers(
        state.profile,
        state.job,
        rows.map((r) => r.field),
      );
      const byId = new Map(suggestions.map((s) => [s.jaaId, s]));
      setRows((prev) =>
        prev.map((r) => {
          const s = byId.get(r.field.jaaId);
          if (!s) return r;
          return {
            ...r,
            meaning: s.detectedMeaning,
            answer: s.suggestedAnswer,
            confidence: s.confidence,
            requiresReview: s.requiresUserReview,
          };
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Suggestion failed.');
    } finally {
      setSuggesting(false);
    }
  }

  const selectedCount = useMemo(() => rows.filter((r) => r.selected).length, [rows]);

  async function fillSelected() {
    const chosen = rows.filter((r) => r.selected && r.answer.trim() !== '');
    if (chosen.length === 0) {
      setError('Select at least one field with a non-empty answer.');
      return;
    }
    setError(null);
    setFilling(true);
    try {
      const instructions: FieldFillInstruction[] = chosen.map((r) => ({
        jaaId: r.field.jaaId,
        value: r.answer,
        fieldType: r.field.fieldType,
      }));
      const res = await sendToWorker<FillResult>({
        type: 'PAGE_FILL_FIELDS',
        fields: instructions,
      });
      if (!res.ok) throw new Error(res.error);
      setFillMsg(
        `Filled ${res.data.filled.length} field(s)` +
          (res.data.skipped.length ? `, skipped ${res.data.skipped.length}.` : '.') +
          ' Review everything on the page. Final submit is manual.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fill failed.');
    } finally {
      setFilling(false);
    }
  }

  function updateRow(jaaId: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.field.jaaId === jaaId ? { ...r, ...patch } : r)));
  }

  return (
    <div>
      <div className="btn-row">
        <Button onClick={detect} loading={detecting}>Detect Fields</Button>
        <Button variant="secondary" onClick={suggest} loading={suggesting} disabled={rows.length === 0}>
          Suggest Answers
        </Button>
      </div>
      <p className="hint">
        Detects only visible inputs on the active tab. Passwords and submit buttons
        are never touched.
      </p>

      <ErrorBanner message={error} />
      {fillMsg && <div className="privacy-note">{fillMsg}</div>}

      {rows.length > 0 && (
        <>
          <div className="privacy-note">
            ⚠️ Please review all answers before filling. The extension never submits —
            <strong> final submit is manual.</strong>
          </div>

          {rows.map((r) => (
            <div className="field-row" key={r.field.jaaId}>
              <div className="top">
                <label className="checkbox-row" style={{ margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={r.selected}
                    onChange={(e) => updateRow(r.field.jaaId, { selected: e.target.checked })}
                  />
                  <strong>{r.field.label}</strong>
                </label>
                <span className={`badge ${confBadge(r.confidence)}`}>{r.confidence}%</span>
              </div>
              <div className="meta">
                type: {r.field.fieldType}
                {r.field.required ? ' · required' : ''}
                {r.meaning ? ` · meaning: ${r.meaning}` : ''}
                {r.requiresReview ? ' · ⚠ review' : ''}
              </div>
              {r.field.options?.length ? (
                <select
                  className="inp"
                  value={r.answer}
                  onChange={(e) => updateRow(r.field.jaaId, { answer: e.target.value })}
                >
                  <option value="">— choose —</option>
                  {r.field.options.map((o, i) => (
                    <option key={i} value={o}>{o}</option>
                  ))}
                </select>
              ) : r.field.fieldType === 'textarea' ? (
                <textarea
                  className="inp"
                  value={r.answer}
                  onChange={(e) => updateRow(r.field.jaaId, { answer: e.target.value })}
                />
              ) : (
                <input
                  className="inp"
                  value={r.answer}
                  onChange={(e) => updateRow(r.field.jaaId, { answer: e.target.value })}
                />
              )}
            </div>
          ))}

          <div className="btn-row" style={{ marginTop: 10 }}>
            <Button onClick={fillSelected} loading={filling} disabled={selectedCount === 0}>
              Fill Selected Fields ({selectedCount})
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function confBadge(c: number): 'good' | 'warn' | 'bad' {
  return c >= 70 ? 'good' : c >= 40 ? 'warn' : 'bad';
}
