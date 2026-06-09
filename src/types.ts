/**
 * Shared types for Job Apply Assistant.
 * Keep these the single source of truth across panel, worker, and content script.
 */

export interface UserProfile {
  name: string;
  location: string;
  roleTitles: string[];
  nationalityWorkStatus: string;
  availability: string;
  onCall: boolean;
  yearsExperience: number;
  mainDomain: string;
  recentCompanies: string[];
  currentRole: string;
  keyStrengths: string[];
  languages: { language: string; level: string }[];
  education: string;
  certifications: string[];
  links: { label: string; url: string }[];
  /** Free-text salary expectation, notice period, etc. the user wants reused. */
  preferences: {
    salaryExpectation: string;
    noticePeriod: string;
    workAuthorization: string;
    workArrangement: string; // hybrid / remote / on-site preference
  };
}

export interface JobPosting {
  jobTitle: string;
  company: string;
  location: string;
  employmentType: string;
  seniority: string;
  summary: string;
  responsibilities: string[];
  requiredSkills: string[];
  niceToHaveSkills: string[];
  domain: string;
  redFlags: string[];
  /** 0-100 model confidence in the extraction. */
  confidence: number;
  /** Captured at extraction time for history. */
  sourceUrl?: string;
}

export interface MatchAnalysis {
  matchLevel: 'Strong' | 'Medium' | 'Weak';
  matchScore: number; // 0-100
  reason: string;
  matchingSkills: string[];
  missingSkills: string[];
  strongSellingPoints: string[];
  riskAreas: string[];
  recommendedApplicationAngle: string;
  cvKeywordsToEmphasize: string[];
}

export interface GeneratedApplicationContent {
  professionalSummary: string;
  shortCoverLetter: string;
  longCoverLetter: string;
  recruiterMessage: string;
  linkedinRecruiterMessage: string;
  whyInterested: string;
  whyGoodFit: string;
  tellAboutYourself: string;
  salaryExpectationAnswer: string;
  noticePeriodAnswer: string;
  workAuthorizationAnswer: string;
  workArrangementAnswer: string;
  technologyExperienceAnswer: string;
}

/** A form field detected on the page by the content script. */
export interface DetectedFormField {
  /** Stable id injected onto the element (data-jaa-id) so we can fill it later. */
  jaaId: string;
  label: string;
  fieldType: 'text' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'email' | 'tel' | 'number' | 'url' | 'unknown';
  /** For select/radio: the available choices, when discoverable. */
  options?: string[];
  placeholder?: string;
  required: boolean;
}

/** A suggested answer for a detected field (from the LLM, user-editable). */
export interface FieldSuggestion {
  jaaId: string;
  fieldLabel: string;
  detectedMeaning: string;
  suggestedAnswer: string;
  confidence: number; // 0-100
  requiresUserReview: boolean;
}

/** The value the user approved to write into a field. */
export interface FieldFillInstruction {
  jaaId: string;
  value: string;
  fieldType: DetectedFormField['fieldType'];
}

export type JobApplicationStatus =
  | 'Viewed'
  | 'Interested'
  | 'Prepared'
  | 'Applied manually'
  | 'Interview'
  | 'Rejected'
  | 'Archived';

export interface JobHistoryItem {
  id: string;
  date: string; // ISO
  jobTitle: string;
  company: string;
  location: string;
  url: string;
  matchScore: number;
  matchLevel: MatchAnalysis['matchLevel'] | '';
  generatedSummary: string;
  notes: string;
  status: JobApplicationStatus;
}

export interface ExtensionSettings {
  llmEndpoint: string;
  modelName: string;
  timeoutMs: number;
  temperature: number;
  /** When true, panel shows the privacy banner. */
  showPrivacyNote: boolean;
}

/** A reusable answer snippet the user keeps for common questions. */
export interface ReusableAnswer {
  id: string;
  question: string;
  answer: string;
}

/** Raw scrape returned by the content script before LLM structuring. */
export interface RawPageContent {
  url: string;
  pageTitle: string;
  headings: string[];
  rawText: string;
}
