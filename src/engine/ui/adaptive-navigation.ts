import type {
  AdaptiveNavItem,
  CommandPaletteItem,
  WorkspaceMemberRole,
  WorkspaceRhythmKey,
  WorkspaceShellConfig,
} from '../../types/shell.types';

interface RhythmRule {
  key: WorkspaceRhythmKey;
  label: string;
  href: string;
  requiredAnyModule: string[]; // kosong berarti selalu aktif
  allowedRoles: WorkspaceMemberRole[];
}

const RHYTHM_RULES: RhythmRule[] = [
  {
    key: 'pulse',
    label: 'Pulse',
    href: '/pulse',
    requiredAnyModule: [],
    allowedRoles: ['OWNER', 'FINANCE', 'CREATIVE', 'STAFF'],
  },
  {
    key: 'people',
    label: 'People',
    href: '/people',
    requiredAnyModule: ['hr_attendance', 'hr_payroll', 'hr_kpi'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    key: 'vault',
    label: 'Vault',
    href: '/vault',
    requiredAnyModule: [
      'fin_cashflow',
      'inv_recipe_bom',
      'inv_sku',
      'service_catalog',
    ],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    key: 'studio',
    label: 'Studio',
    href: '/studio',
    requiredAnyModule: [
      'studio_visual',
      'studio_video',
      'studio_audio',
      'growth_promo',
    ],
    allowedRoles: ['OWNER', 'CREATIVE'],
  },
];

/**
 * Menghasilkan daftar tab Top Navigation Bar yang relevan bagi Package Preset & peran user.
 */
export function resolveAdaptiveNavItems(
  config: WorkspaceShellConfig,
  badges?: Partial<Record<WorkspaceRhythmKey, number>>,
): AdaptiveNavItem[] {
  const enabledSet = new Set(config.enabledModules);

  return RHYTHM_RULES.filter((rule) => {
    const roleAllowed = rule.allowedRoles.includes(config.memberRole);
    if (!roleAllowed) return false;

    if (rule.requiredAnyModule.length === 0) return true;
    return rule.requiredAnyModule.some((mod) => enabledSet.has(mod));
  }).map((rule) => ({
    key: rule.key,
    label: rule.label,
    href: rule.href,
    badgeCount: badges?.[rule.key],
  }));
}

/**
 * Menyaring seluruh item Intent Command Bar agar user hanya dapat melompat
 * ke Master Formula dan entitas yang sesuai paket serta izin perannya.
 */
export function filterCommandItemsByAccess(
  items: CommandPaletteItem[],
  config: WorkspaceShellConfig,
): CommandPaletteItem[] {
  const enabledSet = new Set(config.enabledModules);

  return items.filter((item) => {
    if (item.allowedRoles && !item.allowedRoles.includes(config.memberRole)) {
      return false;
    }
    if (item.requiredModules && item.requiredModules.length > 0) {
      return item.requiredModules.some((mod) => enabledSet.has(mod));
    }
    return true;
  });
}

/**
 * Scoring pencarian niat alami (prioritas: prefix judul > judul mengandung query > keyword niat > subtitle).
 */
export function searchIntentCommands(
  items: CommandPaletteItem[],
  rawQuery: string,
): CommandPaletteItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return items;

  const tokens = q.split(/\s+/).filter(Boolean);

  return items
    .map((item) => {
      const title = item.title.toLowerCase();
      const subtitle = item.subtitle.toLowerCase();
      const keywordsJoined = item.keywords.join(' ').toLowerCase();

      let score = 0;
      for (const token of tokens) {
        if (title.startsWith(token)) score += 10;
        else if (title.includes(token)) score += 6;
        else if (keywordsJoined.includes(token)) score += 5;
        else if (subtitle.includes(token)) score += 2;
        else return { item, score: 0 }; // semua token harus cocok
      }

      // Sedikit preferensi agar Master Formula muncul teratas saat niat aksi diketik
      if (item.kind === 'formula') score += 1;
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}
