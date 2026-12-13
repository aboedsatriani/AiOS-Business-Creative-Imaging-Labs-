import { GoogleGenAI } from '@google/genai';

export const DEFAULT_TRANSLATOR_MODEL = 'gemini-4-hydrogen';

export const ALLOWED_TRANSLATOR_MODELS: ReadonlySet<string> = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
]);

export class GeminiServerError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'GeminiServerError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiServerError(
      503,
      'GEMINI_API_KEY_MISSING',
      'Gemini API key is not configured on the server. Please check Settings > Secrets.',
    );
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }

  return cachedClient;
}

function classifyGeminiUpstreamError(error: unknown): GeminiServerError {
  if (error instanceof GeminiServerError) {
    return error;
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const status =
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as { status?: unknown }).status === 'number'
      ? (error as { status: number }).status
      : undefined;

  if (
    status === 403 ||
    /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMessage)
  ) {
    return new GeminiServerError(
      status === 400 ? 400 : 403,
      'GEMINI_AUTH_ERROR',
      'Gemini API rejected the configured key. Please verify your API key in Settings > Secrets.',
    );
  }

  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    return new GeminiServerError(
      429,
      'GEMINI_QUOTA_EXCEEDED',
      'Gemini API quota limit reached. Please retry shortly or check your API key tier in Settings > Secrets.',
    );
  }

  if (status === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return new GeminiServerError(
      404,
      'GEMINI_MODEL_NOT_FOUND',
      'Requested Gemini model is unavailable.',
    );
  }

  return new GeminiServerError(
    502,
    'GEMINI_UPSTREAM_ERROR',
    'Unable to complete Gemini prompt normalization right now. Please try again.',
  );
}

export async function normalizePromptWithGeminiServer(
  cleanPrompt: string,
  requestedModel?: string,
): Promise<string> {
  const model = requestedModel?.trim() || DEFAULT_TRANSLATOR_MODEL;
  if (!ALLOWED_TRANSLATOR_MODELS.has(model)) {
    throw new GeminiServerError(
      400,
      'INVALID_TRANSLATOR_MODEL',
      `Unsupported translator model "${model}".`,
    );
  }

  const ai = getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Prompt: ${cleanPrompt}`,
      config: {
        systemInstruction:
          'Translate the Indonesian visual art or commercial photography prompt into one concise, natural English prompt (under 120 words) optimized for image generation. Preserve every text inside double quotes ("...") verbatim without translating brand or label names. Keep subject, lighting, camera framing, material texture, and backdrop fidelity. Return ONLY the translated English prompt string with no commentary, quotes wrapper, or markdown.',
      },
    });

    const translated = (response.text ?? '').replace(/\s+/g, ' ').trim();
    if (!translated) {
      throw new GeminiServerError(
        502,
        'GEMINI_EMPTY_RESPONSE',
        'Gemini returned an empty prompt translation.',
      );
    }

    return translated;
  } catch (error) {
    throw classifyGeminiUpstreamError(error);
  }
}
