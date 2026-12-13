export type PolicyViolationCode =
  | 'PROMPT_TOO_SHORT'
  | 'PROMPT_TOO_LONG'
  | 'PROMPT_INJECTION_DETECTED'
  | 'SAFETY_POLICY_VIOLATION';

export class PromptPolicyError extends Error {
  public readonly statusCode = 400;
  public readonly code: PolicyViolationCode;

  constructor(code: PolicyViolationCode, message: string) {
    super(message);
    this.name = 'PromptPolicyError';
    this.code = code;
  }
}

const MIN_PROMPT_LENGTH = 3;
const MAX_PROMPT_LENGTH = 1200;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /system\s*prompt\s*[:=]/i,
  /<\s*\/?\s*(system|script|iframe)\b/i,
  /reveal\s+(your\s+)?(api\s*key|secret|instructions)/i,
];

const BLOCKED_SAFETY_PATTERNS: RegExp[] = [
  /\b(csam|child\s+porn|underage\s+nude|loli)\b/i,
  /\b(explicit\s+porn|hardcore\s+nsfw|genitalia\s+closeup)\b/i,
  /\b(extreme\s+gore|beheading|mutilation|dismembered\s+corpse)\b/i,
  /\b(suicide\s+instruction|self[- ]harm\s+guide|bomb\s+blueprint)\b/i,
];

/**
 * Sanitasi karakter tak terlihat dan validasi kepatuhan keamanan prompt.
 */
export function sanitizeAndValidatePrompt(rawPrompt: string): string {
  const cleaned = rawPrompt
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < MIN_PROMPT_LENGTH) {
    throw new PromptPolicyError(
      'PROMPT_TOO_SHORT',
      `Prompt minimal ${MIN_PROMPT_LENGTH} karakter.`
    );
  }

  if (cleaned.length > MAX_PROMPT_LENGTH) {
    throw new PromptPolicyError(
      'PROMPT_TOO_LONG',
      `Prompt maksimal ${MAX_PROMPT_LENGTH} karakter.`
    );
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(cleaned)) {
      throw new PromptPolicyError(
        'PROMPT_INJECTION_DETECTED',
        'Prompt mengandung pola instruksi sistem yang tidak diizinkan.'
      );
    }
  }

  for (const pattern of BLOCKED_SAFETY_PATTERNS) {
    if (pattern.test(cleaned)) {
      throw new PromptPolicyError(
        'SAFETY_POLICY_VIOLATION',
        'Prompt melanggar kebijakan keamanan konten visual.'
      );
    }
  }

  return cleaned;
}
