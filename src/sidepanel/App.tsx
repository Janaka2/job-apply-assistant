import { useEffect, useState } from 'react';
import { useStore } from './hooks/useStore';
import { sendToWorker } from '../lib/messaging';
import ProfileTab from './components/ProfileTab';
import JobTab from './components/JobTab';
import MatchTab from './components/MatchTab';
import ContentTab from './components/ContentTab';
import FillFormTab from './components/FillFormTab';
import HistoryTab from './components/HistoryTab';
import SettingsTab from './components/SettingsTab';

type TabKey =
  | 'profile'
  | 'job'
  | 'match'
  | 'content'
  | 'fill'
  | 'history'
  | 'settings';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'profile', label: 'Profile' },
  { key: 'job', label: 'Job' },
  { key: 'match', label: 'Match' },
  { key: 'content', label: 'Answers' },
  { key: 'fill', label: 'Fill Form' },
  { key: 'history', label: 'History' },
  { key: 'settings', label: 'Settings' },
];

export default function App() {
  const store = useStore();
  const [tab, setTab] = useState<TabKey>('profile');
  const [llmOk, setLlmOk] = useState<boolean | null>(null);

  // Probe the local LLM on load and whenever the endpoint changes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await sendToWorker<{ reachable: boolean }>({ type: 'PING_LLM' });
      if (!cancelled) setLlmOk(res.ok ? res.data.reachable : false);
    })();
    return () => {
      cancelled = true;
    };
  }, [store.state.settings.llmEndpoint, store.state.settings.modelName]);

  const dotClass =
    llmOk === null ? 'status-dot' : llmOk ? 'status-dot ok' : 'status-dot bad';
  const dotTitle =
    llmOk === null
      ? 'Checking local LLM…'
      : llmOk
        ? 'Local LLM reachable'
        : 'Local LLM not reachable — start your server (see Settings)';

  if (!store.state.loaded) {
    return (
      <div className="app">
        <div className="tab-body">
          <p className="muted">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">
          <span className={dotClass} title={dotTitle} />
          Job Apply Assistant
        </h1>
        <nav className="tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`tab-btn${tab === t.key ? ' active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="tab-body">
        {store.state.settings.showPrivacyNote && (
          <div className="privacy-note">
            Your resume and job data stay on this computer. AI requests are sent only
            to your local LLM endpoint. No cloud AI, no analytics, no auto-submit.
          </div>
        )}

        {tab === 'profile' && <ProfileTab store={store} />}
        {tab === 'job' && <JobTab store={store} />}
        {tab === 'match' && <MatchTab store={store} />}
        {tab === 'content' && <ContentTab store={store} />}
        {tab === 'fill' && <FillFormTab store={store} />}
        {tab === 'history' && <HistoryTab store={store} />}
        {tab === 'settings' && <SettingsTab store={store} llmOk={llmOk} />}
      </main>
    </div>
  );
}
