/**
 * Prompt construction. Every prompt enforces two non-negotiable rules:
 *  1. Use ONLY facts present in the provided profile. Never invent skills,
 *     companies, degrees, achievements, or dates.
 *  2. Return STRICT JSON matching the requested schema, nothing else.
 */

import type {
  DetectedFormField,
  GeneratedApplicationContent,
  JobPosting,
  MatchAnalysis,
  RawPageContent,
  UserProfile,
} from '../types';

const HONESTY_RULES = `
Critical rules you must always follow:
- Use ONLY information explicitly present in the candidate profile. Do NOT invent or
  exaggerate skills, employers, job titles, degrees, certifications, dates, or numbers.
- If the profile does not support a claim, leave it out or say it is not specified.
- Be honest about gaps and weaknesses. Do not misrepresent the candidate.
- Output STRICT, valid JSON only. No markdown, no commentary, no code fences.`;

/** Compact, token-efficient rendering of the profile for prompts. */
export function profileToText(p: UserProfile): string {
  const langs = p.languages.map((l) => `${l.language} (${l.level})`).join(', ');
  return [
    `Name: ${p.name}`,
    `Location: ${p.location}`,
    `Target roles: ${p.roleTitles.join(', ')}`,
    `Work status: ${p.nationalityWorkStatus}`,
    `Availability: ${p.availability}`,
    `On-call available: ${p.onCall ? 'Yes' : 'No'}`,
    `Years of experience: ${p.yearsExperience}`,
    `Main domain: ${p.mainDomain}`,
    `Recent companies/projects: ${p.recentCompanies.join(', ')}`,
    `Current/recent role: ${p.currentRole}`,
    `Key strengths: ${p.keyStrengths.join(', ')}`,
    `Languages: ${langs}`,
    `Education: ${p.education}`,
    `Certifications: ${p.certifications.join(', ')}`,
    `Salary expectation: ${p.preferences.salaryExpectation || 'not specified'}`,
    `Notice period: ${p.preferences.noticePeriod || 'not specified'}`,
    `Work authorization: ${p.preferences.workAuthorization || 'not specified'}`,
    `Work arrangement preference: ${p.preferences.workArrangement || 'not specified'}`,
  ].join('\n');
}

const SYSTEM_BASE =
  'You are a precise, honest career assistant for a senior software engineer. ' +
  'You never fabricate experience. You always return strict JSON.';

// ---------------------------------------------------------------------------
// A. Job extraction
// ---------------------------------------------------------------------------
export function jobExtractionPrompt(page: RawPageContent): {
  system: string;
  user: string;
} {
  const schema = `{
  "jobTitle": "",
  "company": "",
  "location": "",
  "employmentType": "",
  "seniority": "",
  "summary": "",
  "responsibilities": [],
  "requiredSkills": [],
  "niceToHaveSkills": [],
  "domain": "",
  "redFlags": [],
  "confidence": 0
}`;
  const user = `Extract structured job information from the page text below.
Only use what is actually stated. If a field is unknown, use an empty string or empty array.
"confidence" is 0-100 reflecting how clearly this page is a single job posting.
"redFlags" are concerns (vague description, unrealistic requirements, possible scam, missing salary, etc.).
${HONESTY_RULES}

Return JSON with exactly this shape:
${schema}

PAGE TITLE: ${page.pageTitle}
URL: ${page.url}
HEADINGS: ${page.headings.slice(0, 25).join(' | ')}

PAGE TEXT:
"""
${truncate(page.rawText, 12000)}
"""`;
  return { system: SYSTEM_BASE, user };
}

// ---------------------------------------------------------------------------
// B. Resume-job match
// ---------------------------------------------------------------------------
export function matchPrompt(profile: UserProfile, job: JobPosting): {
  system: string;
  user: string;
} {
  const schema = `{
  "matchLevel": "Strong | Medium | Weak",
  "matchScore": 0,
  "reason": "",
  "matchingSkills": [],
  "missingSkills": [],
  "strongSellingPoints": [],
  "riskAreas": [],
  "recommendedApplicationAngle": "",
  "cvKeywordsToEmphasize": []
}`;
  const user = `Compare the candidate against the job and produce an HONEST match analysis.
"matchScore" is 0-100. "matchLevel" must be one of Strong, Medium, Weak.
"missingSkills" are job requirements the profile does not clearly support.
Do not pretend missing skills are present.
${HONESTY_RULES}

Return JSON with exactly this shape:
${schema}

CANDIDATE PROFILE:
${profileToText(profile)}

JOB:
${jobToText(job)}`;
  return { system: SYSTEM_BASE, user };
}

// ---------------------------------------------------------------------------
// C. Application answers
// ---------------------------------------------------------------------------
export function applicationContentPrompt(
  profile: UserProfile,
  job: JobPosting,
  match: MatchAnalysis | null,
): { system: string; user: string } {
  const schema = `{
  "professionalSummary": "",
  "shortCoverLetter": "",
  "longCoverLetter": "",
  "recruiterMessage": "",
  "linkedinRecruiterMessage": "",
  "whyInterested": "",
  "whyGoodFit": "",
  "tellAboutYourself": "",
  "salaryExpectationAnswer": "",
  "noticePeriodAnswer": "",
  "workAuthorizationAnswer": "",
  "workArrangementAnswer": "",
  "technologyExperienceAnswer": ""
}`;
  const angle = match?.recommendedApplicationAngle
    ? `Recommended angle: ${match.recommendedApplicationAngle}\nEmphasize keywords: ${match.cvKeywordsToEmphasize.join(', ')}`
    : '';
  const user = `Write tailored, professional application content for this senior candidate.
Tone: confident, concise, senior, no buzzword stuffing, no fabrication.
- "recruiterMessage" must be at most 3 short lines.
- "linkedinRecruiterMessage" is a polite LinkedIn note (<= 280 chars).
- Salary/notice/authorization/arrangement answers must use the profile's stated values;
  if not specified, give a professional, non-committal answer and note it is to be confirmed.
${HONESTY_RULES}

Return JSON with exactly this shape:
${schema}

${angle}

CANDIDATE PROFILE:
${profileToText(profile)}

JOB:
${jobToText(job)}`;
  return { system: SYSTEM_BASE, user };
}

// ---------------------------------------------------------------------------
// D. Field answer generation
// ---------------------------------------------------------------------------
export function fieldAnswerPrompt(
  profile: UserProfile,
  job: JobPosting,
  fields: DetectedFormField[],
): { system: string; user: string } {
  const schema = `{
  "fields": [
    {
      "fieldId": "",
      "fieldLabel": "",
      "detectedMeaning": "",
      "suggestedAnswer": "",
      "confidence": 0,
      "requiresUserReview": true
    }
  ]
}`;
  const fieldList = fields
    .map(
      (f) =>
        `- fieldId="${f.jaaId}" label="${f.label}" type="${f.fieldType}"` +
        (f.options?.length ? ` options=[${f.options.join(', ')}]` : '') +
        (f.required ? ' (required)' : ''),
    )
    .join('\n');

  const user = `For each application form field below, infer its meaning and suggest an answer
based ONLY on the candidate profile and job. Rules:
- "fieldId" MUST exactly match the provided fieldId.
- For select/radio/checkbox fields, the suggestedAnswer must be one of the given options.
- If you are unsure or the field needs personal data not in the profile, leave
  suggestedAnswer empty, set low confidence, and set requiresUserReview to true.
- "confidence" is 0-100. Always set requiresUserReview true for anything sensitive
  (salary, references, personal identifiers).
- NEVER invent data not present in the profile.
${HONESTY_RULES}

Return JSON with exactly this shape:
${schema}

DETECTED FIELDS:
${fieldList}

CANDIDATE PROFILE:
${profileToText(profile)}

JOB:
${jobToText(job)}`;
  return { system: SYSTEM_BASE, user };
}

// ---------------------------------------------------------------------------
// Helpers & default content
// ---------------------------------------------------------------------------
function jobToText(job: JobPosting): string {
  return [
    `Title: ${job.jobTitle}`,
    `Company: ${job.company}`,
    `Location: ${job.location}`,
    `Employment type: ${job.employmentType}`,
    `Seniority: ${job.seniority}`,
    `Domain: ${job.domain}`,
    `Summary: ${job.summary}`,
    `Responsibilities: ${job.responsibilities.join('; ')}`,
    `Required skills: ${job.requiredSkills.join(', ')}`,
    `Nice-to-have: ${job.niceToHaveSkills.join(', ')}`,
  ].join('\n');
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) + '\n...[truncated]' : text;
}

export function emptyGeneratedContent(): GeneratedApplicationContent {
  return {
    professionalSummary: '',
    shortCoverLetter: '',
    longCoverLetter: '',
    recruiterMessage: '',
    linkedinRecruiterMessage: '',
    whyInterested: '',
    whyGoodFit: '',
    tellAboutYourself: '',
    salaryExpectationAnswer: '',
    noticePeriodAnswer: '',
    workAuthorizationAnswer: '',
    workArrangementAnswer: '',
    technologyExperienceAnswer: '',
  };
}
