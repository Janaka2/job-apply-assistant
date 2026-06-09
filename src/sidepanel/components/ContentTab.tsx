import { useState } from 'react';
import type { Store } from '../hooks/useStore';
import type { JobHistoryItem } from '../../types';
import { generateContent } from '../llm-actions';
import { AnswerBlock, Button, ErrorBanner } from './common';

export default function ContentTab({ store }: { store: Store }) {
  const { state, patch } = store;
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!state.job) return;
    setError(null);
    setLoading(true);
    try {
      const content = await generateContent(state.profile, state.job, state.match);
      patch({ content });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate answers.');
    } finally {
      setLoading(false);
    }
  }

  async function saveToHistory() {
    if (!state.job) return;
    const item: JobHistoryItem = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      jobTitle: state.job.jobTitle,
      company: state.job.company,
      location: state.job.location,
      url: state.job.sourceUrl ?? state.rawPage?.url ?? '',
      matchScore: state.match?.matchScore ?? 0,
      matchLevel: state.match?.matchLevel ?? '',
      generatedSummary: state.content?.professionalSummary ?? '',
      notes: '',
      status: 'Prepared',
    };
    await store.upsertHistory(item);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  const c = state.content;

  return (
    <div>
      {!state.job && <p className="muted">Analyze a job first (Job tab).</p>}

      {state.job && (
        <div className="btn-row">
          <Button onClick={run} loading={loading}>Generate Answers</Button>
          <Button variant="secondary" onClick={saveToHistory} disabled={!state.job}>
            {saved ? 'Saved ✓' : 'Save to History'}
          </Button>
        </div>
      )}
      <ErrorBanner message={error} />

      {c && (
        <div>
          <AnswerBlock title="Professional summary" text={c.professionalSummary} />
          <AnswerBlock title="Short cover letter" text={c.shortCoverLetter} />
          <AnswerBlock title="Long cover letter" text={c.longCoverLetter} />
          <AnswerBlock title="3-line recruiter message" text={c.recruiterMessage} />
          <AnswerBlock title="LinkedIn recruiter message" text={c.linkedinRecruiterMessage} />
          <AnswerBlock title="Why are you interested in this role?" text={c.whyInterested} />
          <AnswerBlock title="Why are you a good fit?" text={c.whyGoodFit} />
          <AnswerBlock title="Tell us about yourself" text={c.tellAboutYourself} />
          <AnswerBlock title="Salary expectation" text={c.salaryExpectationAnswer} />
          <AnswerBlock title="Notice period" text={c.noticePeriodAnswer} />
          <AnswerBlock title="Work authorization" text={c.workAuthorizationAnswer} />
          <AnswerBlock title="Hybrid / remote / on-site" text={c.workArrangementAnswer} />
          <AnswerBlock title="Technology experience" text={c.technologyExperienceAnswer} />
        </div>
      )}
    </div>
  );
}
