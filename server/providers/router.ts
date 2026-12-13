import type { ModelConfig } from '../../src/types/engine.types.ts';
import {
  FalAiAdapter,
  GeminiImageAdapter,
  ProviderUpstreamError,
  ReplicateAdapter,
  type ModelProviderAdapter,
  type ProviderExecutionInput,
  type ProviderExecutionResult,
} from './adapters.ts';

export interface ProviderExecutionWithAudit extends ProviderExecutionResult {
  usedFallback: boolean;
  attempts: Array<{ provider: string; modelSlug: string; error?: string }>;
}

export class ModelProviderRouter {
  private readonly adapters: Map<string, ModelProviderAdapter>;

  constructor(customAdapters?: ModelProviderAdapter[]) {
    const defaults: ModelProviderAdapter[] = customAdapters ?? [
      new GeminiImageAdapter(),
      new FalAiAdapter(),
      new ReplicateAdapter(),
    ];

    this.adapters = new Map(
      defaults.map((adapter) => [adapter.providerName, adapter]),
    );
  }

  public getAdapter(provider: string): ModelProviderAdapter {
    const adapter = this.adapters.get(provider);
    if (!adapter) {
      throw new ProviderUpstreamError(
        provider,
        500,
        `Adapter untuk provider "${provider}" belum terdaftar.`,
      );
    }
    return adapter;
  }

  /**
   * Menjalankan model utama; otomatis pindah ke fallbackModels jika terjadi error upstream retryable.
   */
  public async executeWithFallback(
    input: ProviderExecutionInput,
    fallbackModels: ModelConfig[] = [],
  ): Promise<ProviderExecutionWithAudit> {
    const candidates: ModelConfig[] = [input.model, ...fallbackModels];
    const attempts: Array<{
      provider: string;
      modelSlug: string;
      error?: string;
    }> = [];
    let lastError: unknown;

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      const adapter = this.getAdapter(candidate.provider);

      try {
        const result = await adapter.execute({
          ...input,
          model: candidate,
        });

        attempts.push({
          provider: candidate.provider,
          modelSlug: candidate.slug,
        });
        return {
          ...result,
          usedFallback: i > 0,
          attempts,
        };
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        attempts.push({
          provider: candidate.provider,
          modelSlug: candidate.slug,
          error: message,
        });

        // Hentikan fallback jika error bersifat permanen dari sisi klien (4xx selain 408/429)
        if (error instanceof ProviderUpstreamError && !error.retryable) {
          throw error;
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new ProviderUpstreamError(
          input.model.provider,
          502,
          'Seluruh provider gagal mengeksekusi job.',
        );
  }
}
