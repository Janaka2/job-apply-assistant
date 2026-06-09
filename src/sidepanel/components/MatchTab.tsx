import { useState } from 'react';
import type { Store } from '../hooks/useStore';
import { analyzeMatch } from '../llm-actions';
import { Button, Chips, ErrorBanner } from './common';

export default function MatchTab({ store }: { store: Store }) {
  const { state, patch } = store;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!state.job) return;
    setError(null);
    setLoading(true);
    try {
      const match = await analyzeMatch(state.profile, state.job);
      patch({ match });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to analyze match.');
    } finally {
      setLoading(false);
    }
  }

  const m = state.match;

  return (
    <div>
      {!state.job && <p className="muted">Analyze a job first (Job tab).</p>}

      {state.job && (
        <div className="btn-row">
          <Button onClick={run} loading={loading}>Generate Match</Button>
        </div>
      )}
      <ErrorBanner message={error} />

      {m && (
        <>
          <div className="card">
            <div className="kv">
              <span className="k">Match</span>
              <span className={`badge ${m.matchLevel}`}>{m.matchLevel} · {m.matchScore}%</span>
            </div>
            {m.reason && <p className="muted" style={{ lineHeight: 1.45 }}>{m.reason}</p>}
            {m.recommendedApplicationAngle && (
              <>
                <div className="section-title">Recommended angle</div>
                <p className="muted" style={{ lineHeight: 1.45 }}>{m.recommendedApplicationAngle}</p>
              </>
            )}
          </div>

          <div className="section-title">Matching skills</div>
          <Chips items={m.matchingSkills} kind="good" />

          <div className="section-title">Missing skills</div>
          <Chips items={m.missingSkills} kind="bad" />

          <div className="section-title">Strong selling points</div>
          <Chips items={m.strongSellingPoints} />

          <div className="section-title">Risk areas / weaknesses</div>
          <Chips items={m.riskAreas} kind="bad" />

          <div className="section-title">CV keywords to emphasize</div>
          <Chips items={m.cvKeywordsToEmphasize} />
        </>
      )}
    </div>
  );
}
