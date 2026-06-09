/**
 * Panel-side orchestration: build a prompt, ask the service worker to run it on
 * the local LLM, then parse the strict-JSON response. All network egress happens
 * in the worker; this module only constructs prompts and parses results.
 */

import { extractJsonObject } from '../lib/local-llm-client';
import { sendToWorker } from '../lib/messaging';
import {
  applicationContentPrompt,
  fieldAnswerPrompt,
  jobExtractionPrompt,
  matchPrompt,
} from '../lib/prompt-engine';
import type {
  DetectedFormField,
  FieldSuggestion,
  GeneratedApplicationContent,
  JobPosting,
  MatchAnalysis,
  RawPageContent,
  UserProfile,
} from '../types';

async function runJson<T>(system: string, user: string, temperature?: number): Promise<T> {
  const res = await sendToWorker<{ text: string }>({
    type: 'LLM_CHAT',
    system,
    user,
    temperature,
  });
  if (!res.ok) throw new Error(res.error);
  return extractJsonObject<T>(res.data.text);
}

export async function extractJob(page: RawPageContent): Promise<JobPosting> {
  const { system, user } = jobExtractionPrompt(page);
  const job = await runJson<JobPosting>(system, user);
  job.sourceUrl = page.url;
  // Defensive defaults so the UI never crashes on a sparse model response.
  return {
    jobTitle: job.jobTitle ?? '',
    company: job.company ?? '',
    location: job.location ?? '',
    employmentType: job.employmentType ?? '',
    seniority: job.seniority ?? '',
    summary: job.summary ?? '',
    responsibilities: job.responsibilities ?? [],
    requiredSkills: job.requiredSkills ?? [],
    niceToHaveSkills: job.niceToHaveSkills ?? [],
    domain: job.domain ?? '',
    redFlags: job.redFlags ?? [],
    confidence: Number(job.confidence) || 0,
    sourceUrl: page.url,
  };
}

export async function analyzeMatch(
  profile: UserProfile,
  job: JobPosting,
): Promise<MatchAnalysis> {
  const { system, user } = matchPrompt(profile, job);
  const m = await runJson<MatchAnalysis>(system, user);
  return {
    matchLevel: (['Strong', 'Medium', 'Weak'].includes(m.matchLevel) ? m.matchLevel : 'Medium') as MatchAnalysis['matchLevel'],
    matchScore: Number(m.matchScore) || 0,
    reason: m.reason ?? '',
    matchingSkills: m.matchingSkills ?? [],
    missingSkills: m.missingSkills ?? [],
    strongSellingPoints: m.strongSellingPoints ?? [],
    riskAreas: m.riskAreas ?? [],
    recommendedApplicationAngle: m.recommendedApplicationAngle ?? '',
    cvKeywordsToEmphasize: m.cvKeywordsToEmphasize ?? [],
  };
}

export async function generateContent(
  profile: UserProfile,
  job: JobPosting,
  match: MatchAnalysis | null,
): Promise<GeneratedApplicationContent> {
  const { system, user } = applicationContentPrompt(profile, job, match);
  // Slightly higher temperature for more natural writing.
  return runJson<GeneratedApplicationContent>(system, user, 0.35);
}

export async function suggestFieldAnswers(
  profile: UserProfile,
  job: JobPosting,
  fields: DetectedFormField[],
): Promise<FieldSuggestion[]> {
  const { system, user } = fieldAnswerPrompt(profile, job, fields);
  const parsed = await runJson<{ fields: Array<Record<string, unknown>> }>(system, user);
  const raw = Array.isArray(parsed.fields) ? parsed.fields : [];
  // Map model output back onto our detected fields by fieldId.
  return raw.map((f) => ({
    jaaId: String(f.fieldId ?? ''),
    fieldLabel: String(f.fieldLabel ?? ''),
    detectedMeaning: String(f.detectedMeaning ?? ''),
    suggestedAnswer: String(f.suggestedAnswer ?? ''),
    confidence: Number(f.confidence) || 0,
    requiresUserReview: f.requiresUserReview !== false,
  }));
}
