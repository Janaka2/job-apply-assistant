import { useState } from 'react';
import type { Store } from '../hooks/useStore';
import type { RawPageContent } from '../../types';
import { sendToWorker } from '../../lib/messaging';
import { extractJob } from '../llm-actions';
import { Button, Chips, ErrorBanner } from './common';

export default function JobTab({ store }: { store: Store }) {
  const { state, patch } = store;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analyze() {
    setError(null);
    setLoading(true);
    try {
      // 1) Scrape visible page text via the content script (user-triggered).
      const scrape = await sendToWorker<RawPageContent>({ type: 'PAGE_EXTRACT' });
      if (!scrape.ok) throw new Error(scrape.error);
      patch({ rawPage: scrape.data });

      // 2) Structure it with the local LLM.
      const job = await extractJob(scrape.data);
      patch({ job, match: null, content: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to analyze page.');
    } finally {
      setLoading(false);
    }
  }

  const job = state.job;
  const confColor =
    job && job.confidence >= 70 ? 'good' : job && job.confidence >= 40 ? 'warn' : 'bad';

  return (
    <div>
      <div className="btn-row">
        <Button onClick={analyze} loading={loading}>Analyze Current Page</Button>
      </div>
      <p className="hint">
        Reads only the visible text of the active tab, on your click. Open a job
        posting first. If it fails, refresh the page and retry.
      </p>

      <ErrorBanner message={error} />

      {!job && !loading && <p className="muted">No job analyzed yet.</p>}

      {job && (
        <div className="card">
          <h3>{job.jobTitle || '(title not detected)'}</h3>
          <div className="kv"><span className="k">Company</span><span>{job.company || '—'}</span></div>
          <div className="kv"><span className="k">Location</span><span>{job.location || '—'}</span></div>
          <div className="kv"><span className="k">Type</span><span>{job.employmentType || '—'}</span></div>
          <div className="kv"><span className="k">Seniority</span><span>{job.seniority || '—'}</span></div>
          <div className="kv"><span className="k">Domain</span><span>{job.domain || '—'}</span></div>
          <div className="kv">
            <span className="k">Confidence</span>
            <span className={`badge ${confColor}`}>{job.confidence}%</span>
          </div>

          {job.summary && (
            <>
              <div className="section-title">Summary</div>
              <p className="muted" style={{ lineHeight: 1.45 }}>{job.summary}</p>
            </>
          )}

          <div className="section-title">Required skills</div>
          <Chips items={job.requiredSkills} />

          <div className="section-title">Nice to have</div>
          <Chips items={job.niceToHaveSkills} />

          {job.responsibilities.length > 0 && (
            <>
              <div className="section-title">Responsibilities</div>
              <ul className="muted" style={{ margin: 0, paddingLeft: 16 }}>
                {job.responsibilities.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </>
          )}

          {job.redFlags.length > 0 && (
            <>
              <div className="section-title">Red flags / unclear</div>
              <Chips items={job.redFlags} kind="bad" />
            </>
          )}
        </div>
      )}
    </div>
  );
}
