// Business Pillar 4: Studio — Smart Prompt Compiler, Multi-Modal Adapters & Cloudflare R2 Storage.
// TODO(ANTIGRAVITY): Register production LLM, Image (Imagen/Flux), Video (Veo/Kling), and Audio adapters
// implementing MultiModalPluginAdapter and emit STUDIO_ASSET_PUBLISHED events upon R2 upload.

export { R2StorageService } from '../../engine/storage/r2-storage.ts';
export type {
  MediaPluginResult,
  ModalityKind,
  MultiModalPluginAdapter,
} from '../../core/contracts/architecture.contract.ts';
