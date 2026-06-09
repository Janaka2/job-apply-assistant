/**
 * All persistence goes through chrome.storage.local.
 * Nothing here ever leaves the machine. We deliberately do NOT store
 * passwords, cookies, tokens, or anything not needed for the feature.
 */

import type {
  ExtensionSettings,
  JobHistoryItem,
  ReusableAnswer,
  UserProfile,
} from '../types';

const KEYS = {
  profile: 'profile',
  resumeText: 'resumeText',
  settings: 'settings',
  history: 'jobHistory',
  reusable: 'reusableAnswers',
} as const;

// ---- Defaults --------------------------------------------------------------

export const DEFAULT_SETTINGS: ExtensionSettings = {
  llmEndpoint: 'http://127.0.0.1:1234/v1/chat/completions',
  modelName: 'google/gemma-4-e2b',
  timeoutMs: 60000,
  temperature: 0.2,
  showPrivacyNote: true,
};

/** Seed profile for Janaka — fully editable in the UI. */
export const SEED_PROFILE: UserProfile = {
  name: 'Janaka Premathilaka',
  location: 'Zug 6300, Switzerland',
  roleTitles: [
    'Senior Java Developer',
    'Senior Full-Stack Java Developer',
    'Lead Java Developer',
  ],
  nationalityWorkStatus: 'Belgian national, Swiss C Permit',
  availability: '2 months notice',
  onCall: true,
  yearsExperience: 22,
  mainDomain: 'Banking, financial systems, public sector, enterprise Java systems',
  recentCompanies: [
    'UBS',
    'Credit Suisse',
    'Cognizant',
    'European Commission',
    'Johnson & Johnson',
    'Nokia Siemens',
    'Union Bank of Colombo',
  ],
  currentRole: 'Senior Full-Stack Java Developer / Lead at UBS / Cognizant',
  keyStrengths: [
    'Java 11-17',
    'Spring Boot',
    'Microservices',
    'Cloud-native architecture',
    'Mission-critical banking systems',
    'Low-latency distributed systems',
    'Oracle DB',
    'Linux scripting',
    'CI/CD',
    'Kubernetes',
    'Docker',
    'Jenkins',
    'Grafana',
    'Angular',
    'React',
    'TypeScript',
    'REST',
    'GraphQL',
    'SQL',
    'Hibernate',
    'JUnit',
    'Mockito',
    'TDD',
    'Scrum / SAFe',
    'Production support',
    'Application maintenance',
    'On-call / Pikett',
    'Legacy modernization',
    'Application archiving',
    'RPA with LLMs',
    'Agentic RAG',
  ],
  languages: [
    { language: 'English', level: 'Full professional' },
    { language: 'German', level: 'Intermediate B1' },
    { language: 'French', level: 'Basic' },
    { language: 'Dutch', level: 'Basic' },
    { language: 'Sinhalese', level: 'Native' },
  ],
  education: 'BSc in Computer Science, Statistics, Mathematics',
  certifications: [
    'Spring Certified Professional (in progress)',
    'SCJP',
    'SCBCD',
    'SCEA1',
    'SCWCD',
    'AI & ChatGPT completions',
  ],
  links: [
    { label: 'Website', url: 'https://janaka.me/' },
    { label: 'GitHub', url: 'https://github.com/Janaka2?tab=repositories' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/janakapremathilaka/' },
  ],
  preferences: {
    salaryExpectation: '',
    noticePeriod: '2 months',
    workAuthorization: 'Belgian national with Swiss C Permit — fully authorized to work in Switzerland and the EU.',
    workArrangement: 'Open to hybrid and on-site in the Zug / Zurich area; remote possible.',
  },
};

// ---- Generic helpers -------------------------------------------------------

async function get<T>(key: string): Promise<T | undefined> {
  const obj = await chrome.storage.local.get(key);
  return obj[key] as T | undefined;
}

async function set(key: string, value: unknown): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

// ---- Profile ---------------------------------------------------------------

export async function getProfile(): Promise<UserProfile> {
  return (await get<UserProfile>(KEYS.profile)) ?? SEED_PROFILE;
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await set(KEYS.profile, profile);
}

export async function deleteProfile(): Promise<void> {
  await chrome.storage.local.remove(KEYS.profile);
}

export async function getResumeText(): Promise<string> {
  return (await get<string>(KEYS.resumeText)) ?? '';
}

export async function saveResumeText(text: string): Promise<void> {
  await set(KEYS.resumeText, text);
}

// ---- Settings --------------------------------------------------------------

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await get<Partial<ExtensionSettings>>(KEYS.settings);
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await set(KEYS.settings, settings);
}

// ---- History ---------------------------------------------------------------

export async function getHistory(): Promise<JobHistoryItem[]> {
  return (await get<JobHistoryItem[]>(KEYS.history)) ?? [];
}

export async function saveHistoryItem(item: JobHistoryItem): Promise<void> {
  const history = await getHistory();
  const idx = history.findIndex((h) => h.id === item.id);
  if (idx >= 0) history[idx] = item;
  else history.unshift(item);
  await set(KEYS.history, history);
}

export async function deleteHistoryItem(id: string): Promise<void> {
  const history = (await getHistory()).filter((h) => h.id !== id);
  await set(KEYS.history, history);
}

// ---- Reusable answers ------------------------------------------------------

export async function getReusableAnswers(): Promise<ReusableAnswer[]> {
  return (await get<ReusableAnswer[]>(KEYS.reusable)) ?? [];
}

export async function saveReusableAnswers(answers: ReusableAnswer[]): Promise<void> {
  await set(KEYS.reusable, answers);
}

// ---- Bulk export / import / wipe -------------------------------------------

export interface ExportBundle {
  exportedAt: string;
  profile: UserProfile;
  resumeText: string;
  settings: ExtensionSettings;
  jobHistory: JobHistoryItem[];
  reusableAnswers: ReusableAnswer[];
}

export async function exportAll(): Promise<ExportBundle> {
  return {
    exportedAt: new Date().toISOString(),
    profile: await getProfile(),
    resumeText: await getResumeText(),
    settings: await getSettings(),
    jobHistory: await getHistory(),
    reusableAnswers: await getReusableAnswers(),
  };
}

export async function importAll(bundle: Partial<ExportBundle>): Promise<void> {
  if (bundle.profile) await saveProfile(bundle.profile);
  if (typeof bundle.resumeText === 'string') await saveResumeText(bundle.resumeText);
  if (bundle.settings) await saveSettings({ ...DEFAULT_SETTINGS, ...bundle.settings });
  if (bundle.jobHistory) await set(KEYS.history, bundle.jobHistory);
  if (bundle.reusableAnswers) await saveReusableAnswers(bundle.reusableAnswers);
}

/** Removes every key this extension owns. */
export async function deleteAllData(): Promise<void> {
  await chrome.storage.local.remove(Object.values(KEYS));
}
