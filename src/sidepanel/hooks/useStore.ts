/**
 * Central side-panel state. Holds everything the tabs share (profile, current
 * job, match, generated content, detected fields) plus loaders/savers backed
 * by chrome.storage.local. Kept simple on purpose — no external state library.
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  DetectedFormField,
  ExtensionSettings,
  FieldSuggestion,
  GeneratedApplicationContent,
  JobHistoryItem,
  JobPosting,
  MatchAnalysis,
  RawPageContent,
  UserProfile,
} from '../../types';
import * as store from '../../lib/storage';

export interface AppState {
  loaded: boolean;
  profile: UserProfile;
  resumeText: string;
  settings: ExtensionSettings;
  history: JobHistoryItem[];

  rawPage: RawPageContent | null;
  job: JobPosting | null;
  match: MatchAnalysis | null;
  content: GeneratedApplicationContent | null;
  fields: DetectedFormField[];
  suggestions: FieldSuggestion[];
}

const initialState: AppState = {
  loaded: false,
  profile: store.SEED_PROFILE,
  resumeText: '',
  settings: store.DEFAULT_SETTINGS,
  history: [],
  rawPage: null,
  job: null,
  match: null,
  content: null,
  fields: [],
  suggestions: [],
};

export function useStore() {
  const [state, setState] = useState<AppState>(initialState);

  const patch = useCallback((p: Partial<AppState>) => {
    setState((prev) => ({ ...prev, ...p }));
  }, []);

  useEffect(() => {
    (async () => {
      const [profile, resumeText, settings, history] = await Promise.all([
        store.getProfile(),
        store.getResumeText(),
        store.getSettings(),
        store.getHistory(),
      ]);
      setState((prev) => ({
        ...prev,
        loaded: true,
        profile,
        resumeText,
        settings,
        history,
      }));
    })();
  }, []);

  // ---- Persisted setters ----
  const saveProfile = useCallback(async (profile: UserProfile) => {
    await store.saveProfile(profile);
    patch({ profile });
  }, [patch]);

  const saveResumeText = useCallback(async (resumeText: string) => {
    await store.saveResumeText(resumeText);
    patch({ resumeText });
  }, [patch]);

  const saveSettings = useCallback(async (settings: ExtensionSettings) => {
    await store.saveSettings(settings);
    patch({ settings });
  }, [patch]);

  const refreshHistory = useCallback(async () => {
    patch({ history: await store.getHistory() });
  }, [patch]);

  const upsertHistory = useCallback(async (item: JobHistoryItem) => {
    await store.saveHistoryItem(item);
    patch({ history: await store.getHistory() });
  }, [patch]);

  const removeHistory = useCallback(async (id: string) => {
    await store.deleteHistoryItem(id);
    patch({ history: await store.getHistory() });
  }, [patch]);

  return {
    state,
    patch,
    saveProfile,
    saveResumeText,
    saveSettings,
    refreshHistory,
    upsertHistory,
    removeHistory,
  };
}

export type Store = ReturnType<typeof useStore>;
