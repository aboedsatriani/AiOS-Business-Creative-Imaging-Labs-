import type { FormulaPillar, SemanticTone } from './formula-ui.types';

export type WorkspaceRhythmKey = 'pulse' | 'people' | 'vault' | 'studio';

export type WorkspaceMemberRole = 'OWNER' | 'FINANCE' | 'CREATIVE' | 'STAFF';

export type SubscriptionTier = 'SOLO' | 'TEAM' | 'SCALE';

export interface WorkspaceBranchOption {
  id: string;
  name: string;
  city: string;
}

export interface WorkspaceShellConfig {
  workspaceId: string;
  workspaceName: string;
  packageId: string;
  sectorLabel: string;
  subscriptionTier: SubscriptionTier;
  memberRole: WorkspaceMemberRole;
  enabledModules: string[]; // dari package_presets.module_manifest.enabled
  user: {
    name: string;
    email: string;
    oauthProvider: 'google' | 'apple';
  };
  branches?: WorkspaceBranchOption[]; // aktif khusus paket SCALE
}

export interface AdaptiveNavItem {
  key: WorkspaceRhythmKey;
  label: string;
  href: string;
  badgeCount?: number;
}

export type CommandItemKind = 'formula' | 'entity' | 'space';

export interface CommandPaletteItem {
  id: string;
  kind: CommandItemKind;
  title: string;
  subtitle: string;
  href: string;
  keywords: string[]; // kata kunci niat alami ID/EN (mis. "gaji", "lembur", "boncos")
  pillar?: FormulaPillar;
  metaTag?: string; // mis. "Estimasi 18 dtk" atau "Stok 42 · Mengendap"
  tone?: SemanticTone;
  requiredModules?: string[];
  allowedRoles?: WorkspaceMemberRole[];
}
