import type { Store } from '../hooks/useStore';
import type { JobApplicationStatus, JobHistoryItem } from '../../types';
import { Button } from './common';

const STATUSES: JobApplicationStatus[] = [
  'Viewed',
  'Interested',
  'Prepared',
  'Applied manually',
  'Interview',
  'Rejected',
  'Archived',
];

export default function HistoryTab({ store }: { store: Store }) {
  const { state } = store;

  function update(item: JobHistoryItem, patch: Partial<JobHistoryItem>) {
    store.upsertHistory({ ...item, ...patch });
  }

  if (state.history.length === 0) {
    return <p className="muted">No saved applications yet. Use "Save to History" on the Answers tab.</p>;
  }

  return (
    <div>
      {state.history.map((h) => (
        <div className="card history-item" key={h.id}>
          <div className="answer-head">
            <strong>{h.jobTitle || '(untitled)'}</strong>
            {h.matchLevel && <span className={`badge ${h.matchLevel}`}>{h.matchLevel} {h.matchScore}%</span>}
          </div>
          <div className="kv"><span className="k">Company</span><span>{h.company || '—'}</span></div>
          <div className="kv"><span className="k">Location</span><span>{h.location || '—'}</span></div>
          {h.url && (
            <div className="kv">
              <span className="k">URL</span>
              <a href={h.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                {trim(h.url)}
              </a>
            </div>
          )}
          <div className="when">{new Date(h.date).toLocaleString()}</div>

          <label className="field" style={{ marginTop: 8 }}>
            <span>Status</span>
            <select
              className="inp"
              value={h.status}
              onChange={(e) => update(h, { status: e.target.value as JobApplicationStatus })}
            >
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <label className="field">
            <span>Notes</span>
            <textarea
              className="inp"
              value={h.notes}
              onChange={(e) => update(h, { notes: e.target.value })}
            />
          </label>

          <Button variant="danger" small onClick={() => store.removeHistory(h.id)}>
            Delete
          </Button>
        </div>
      ))}
    </div>
  );
}

function trim(url: string) {
  return url.length > 48 ? url.slice(0, 48) + '…' : url;
}
