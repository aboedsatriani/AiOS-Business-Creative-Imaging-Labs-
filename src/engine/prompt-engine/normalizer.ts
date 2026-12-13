export interface NormalizePromptOptions {
  apiEndpoint?: string;
  translatorModel?: string;
  timeoutMs?: number;
  useServerApi?: boolean;
}

export interface NormalizedPromptResult {
  normalized: string;
  detectedLanguage: 'id' | 'en';
  usedLlm: boolean;
}

const INDONESIAN_MARKERS =
  /\b(yang|dengan|di\s+atas|di\s+dalam|latar|cahaya|meja|botol|makanan|minuman|produk|wanita|pria|anak|kayu|batu|putih|hitam|hangat|elegan|minimalis|estetik|foto|gambar|suasana|pemandangan|jalanan|ruangan)\b/i;

const VISUAL_GLOSSARY_FALLBACK: Array<[RegExp, string]> = [
  [/\bdi atas meja kayu\b/gi, 'on a rustic wooden table'],
  [/\bdi atas batu\b/gi, 'on a natural textured stone surface'],
  [/\blatar belakang putih\b/gi, 'pure seamless white studio backdrop'],
  [/\blatar belakang gelap\b/gi, 'moody dark matte studio backdrop'],
  [/\bcahaya alami\b/gi, 'soft natural daylight'],
  [/\bcahaya hangat\b/gi, 'warm golden ambient lighting'],
  [/\bfoto produk\b/gi, 'commercial studio product photograph of'],
  [/\bbotol skincare\b/gi, 'minimalist frosted skincare serum bottle'],
  [/\bkemasan makanan\b/gi, 'artisan food packaging'],
  [/\bestetik\b/gi, 'editorial aesthetic'],
  [/\bminimalis\b/gi, 'clean minimalist'],
  [/\bmewah\b/gi, 'luxury high-end'],
];

const DEFAULT_API_ENDPOINT = '/api/gemini/normalize-prompt';
const DEFAULT_TIMEOUT_MS = 6000;

export function detectPromptLanguage(text: string): 'id' | 'en' {
  return INDONESIAN_MARKERS.test(text) ? 'id' : 'en';
}

/**
 * Fallback deterministik untuk mengubah frasa visual Bahasa Indonesia menjadi
 * deskripsi fotografi berbahasa Inggris sambil menjaga teks di dalam tanda kutip "..."
 * (nama brand/label) tetap utuh verbatim.
 */
export function applyDeterministicGlossary(text: string): string {
  const quotedSegments: string[] = [];
  const placeholderText = text.replace(/"[^"]*"/g, (match) => {
    const token = `__CIL_BRAND_TOKEN_${quotedSegments.length}__`;
    quotedSegments.push(match);
    return token;
  });

  let translated = placeholderText;
  for (const [pattern, replacement] of VISUAL_GLOSSARY_FALLBACK) {
    translated = translated.replace(pattern, replacement);
  }

  // Rapikan spasi ganda lalu kembalikan seluruh segmen brand yang dikutip verbatim.
  translated = translated.replace(/\s+/g, ' ').trim();
  quotedSegments.forEach((segment, index) => {
    translated = translated.replace(`__CIL_BRAND_TOKEN_${index}__`, segment);
  });

  return translated;
}

/**
 * Menormalisasi prompt Bahasa Indonesia menjadi English visual prompt melalui endpoint
 * server `/api/gemini/normalize-prompt` (tanpa memanggil Gemini API langsung dari browser).
 * Jika mode deterministik dipilih atau server tidak terjangkau/timeout, otomatis jatuh ke
 * fallback glosarium deterministik agar pipeline tetap lancar.
 */
export async function normalizePromptToVisualEnglish(
  cleanPrompt: string,
  options?: NormalizePromptOptions
): Promise<NormalizedPromptResult> {
  const trimmed = cleanPrompt.trim();
  const detectedLanguage = detectPromptLanguage(trimmed);

  if (detectedLanguage === 'en' || trimmed.length === 0) {
    return {
      normalized: trimmed,
      detectedLanguage,
      usedLlm: false,
    };
  }

  const shouldCallServer =
    options?.useServerApi !== false &&
    (typeof window !== 'undefined' || Boolean(options?.apiEndpoint));

  if (!shouldCallServer) {
    return {
      normalized: applyDeterministicGlossary(trimmed),
      detectedLanguage: 'id',
      usedLlm: false,
    };
  }

  const endpoint = options?.apiEndpoint?.trim() || DEFAULT_API_ENDPOINT;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        prompt: trimmed,
        ...(options?.translatorModel
          ? { translatorModel: options.translatorModel }
          : {}),
      }),
    });

    if (!response.ok) {
      return {
        normalized: applyDeterministicGlossary(trimmed),
        detectedLanguage: 'id',
        usedLlm: false,
      };
    }

    const payload = (await response.json()) as {
      normalized?: unknown;
      detectedLanguage?: unknown;
      usedLlm?: unknown;
    };

    const candidateText =
      typeof payload.normalized === 'string'
        ? payload.normalized.replace(/\s+/g, ' ').trim()
        : '';

    if (!candidateText) {
      return {
        normalized: applyDeterministicGlossary(trimmed),
        detectedLanguage: 'id',
        usedLlm: false,
      };
    }

    return {
      normalized: candidateText,
      detectedLanguage: payload.detectedLanguage === 'en' ? 'en' : 'id',
      usedLlm: Boolean(payload.usedLlm),
    };
  } catch {
    return {
      normalized: applyDeterministicGlossary(trimmed),
      detectedLanguage: 'id',
      usedLlm: false,
    };
  } finally {
    clearTimeout(timeoutHandle);
  }
}
