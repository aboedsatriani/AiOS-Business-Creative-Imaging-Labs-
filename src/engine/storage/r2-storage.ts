import crypto from 'node:crypto';

export interface UploadAssetBufferInput {
  key: string;
  buffer: Buffer;
  mimeType: string;
}

export interface UploadAssetResult {
  key: string;
  bucket: string;
  sizeBytes: number;
  mimeType: string;
  mode: 'r2' | 'memory';
}

interface StoredMemoryAsset {
  buffer: Buffer;
  mimeType: string;
  uploadedAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __cilR2MemoryStore: Map<string, StoredMemoryAsset> | undefined;
}

function getMemoryStore(): Map<string, StoredMemoryAsset> {
  if (!globalThis.__cilR2MemoryStore) {
    globalThis.__cilR2MemoryStore = new Map();
  }
  return globalThis.__cilR2MemoryStore;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB max selfie upload

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function validateSafeR2Key(rawKey: string): string {
  const key = rawKey.trim().replace(/^\/+/, '');
  if (
    !key ||
    key.length > 320 ||
    key.includes('..') ||
    key.includes('\\') ||
    /[^a-zA-Z0-9/_\-.]/.test(key)
  ) {
    throw new Error('Kunci objek penyimpanan tidak valid.');
  }
  return key;
}

/**
 * Zero-dependency Cloudflare R2 (S3-compatible SigV4) private bucket storage service.
 * Credentials are read strictly from server-side process.env.
 * Falls back cleanly to a process-local memory store in dev/preview when R2 env vars are unset.
 */
export class R2StorageService {
  private readonly accountId: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly bucket: string;

  constructor() {
    this.accountId = (process.env.CLOUDFLARE_R2_ACCOUNT_ID ?? '').trim();
    this.accessKeyId = (process.env.CLOUDFLARE_R2_ACCESS_KEY_ID ?? '').trim();
    this.secretAccessKey = (
      process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY ?? ''
    ).trim();
    this.bucket = (
      process.env.CLOUDFLARE_R2_BUCKET_NAME ?? 'cil-private-assets'
    ).trim();
  }

  public isConfigured(): boolean {
    return Boolean(
      this.accountId &&
        this.accessKeyId &&
        this.secretAccessKey &&
        this.bucket,
    );
  }

  private getHost(): string {
    return `${this.accountId}.r2.cloudflarestorage.com`;
  }

  public async uploadAssetBuffer(
    input: UploadAssetBufferInput,
  ): Promise<UploadAssetResult> {
    const key = validateSafeR2Key(input.key);
    const mimeType = (input.mimeType || 'image/jpeg').toLowerCase().trim();

    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      throw new Error(
        'Format file tidak didukung. Gunakan foto JPEG, PNG, atau WebP.',
      );
    }

    if (input.buffer.byteLength === 0 || input.buffer.byteLength > MAX_UPLOAD_BYTES) {
      throw new Error('Ukuran foto harus antara 1 byte hingga 5 MB.');
    }

    if (!this.isConfigured()) {
      getMemoryStore().set(key, {
        buffer: input.buffer,
        mimeType,
        uploadedAt: new Date().toISOString(),
      });
      return {
        key,
        bucket: 'preview-memory',
        sizeBytes: input.buffer.byteLength,
        mimeType,
        mode: 'memory',
      };
    }

    const host = this.getHost();
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const region = 'auto';
    const service = 's3';
    const payloadHash = sha256Hex(input.buffer);
    const encodedPath = `/${encodeRfc3986(this.bucket)}/${key
      .split('/')
      .map(encodeRfc3986)
      .join('/')}`;

    const canonicalHeaders =
      `content-type:${mimeType}\n` +
      `host:${host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

    const canonicalRequest = [
      'PUT',
      encodedPath,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, service);
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto
      .createHmac('sha256', kSigning)
      .update(stringToSign)
      .digest('hex');

    const authHeader = `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const response = await fetch(`https://${host}${encodedPath}`, {
      method: 'PUT',
      headers: {
        'Content-Type': mimeType,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: authHeader,
      },
      body: new Uint8Array(input.buffer),
    });

    if (!response.ok) {
      throw new Error(`Unggah bukti foto R2 gagal (HTTP ${response.status}).`);
    }

    return {
      key,
      bucket: this.bucket,
      sizeBytes: input.buffer.byteLength,
      mimeType,
      mode: 'r2',
    };
  }

  /**
   * Generates a short-lived SigV4 presigned GET URL for private attendance proof images.
   */
  public getSignedReadUrl(rawKey: string, expiresInSeconds = 900): string | null {
    const key = validateSafeR2Key(rawKey);
    if (!this.isConfigured()) {
      return null;
    }

    const ttl = Math.min(3600, Math.max(60, Math.round(expiresInSeconds)));
    const host = this.getHost();
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const region = 'auto';
    const service = 's3';
    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const encodedPath = `/${encodeRfc3986(this.bucket)}/${key
      .split('/')
      .map(encodeRfc3986)
      .join('/')}`;

    const queryPairs: Array<[string, string]> = [
      ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
      ['X-Amz-Credential', `${this.accessKeyId}/${credentialScope}`],
      ['X-Amz-Date', amzDate],
      ['X-Amz-Expires', String(ttl)],
      ['X-Amz-SignedHeaders', 'host'],
    ];

    const canonicalQuery = queryPairs
      .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
      .join('&');

    const canonicalRequest = [
      'GET',
      encodedPath,
      canonicalQuery,
      `host:${host}\n`,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, service);
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto
      .createHmac('sha256', kSigning)
      .update(stringToSign)
      .digest('hex');

    return `https://${host}${encodedPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  }
}
