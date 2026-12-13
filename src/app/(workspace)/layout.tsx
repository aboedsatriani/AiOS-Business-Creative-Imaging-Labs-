import React, { useMemo } from 'react';
import { GlobalWorkspaceShell } from '../../components/shell/GlobalWorkspaceShell';
import { useFirebaseAuth } from '../../contexts/FirebaseAuthContext';
import {
  formatIdr,
  getSlowMovingItems,
} from '../../data/masterFormulaRegistry';
import { AsyncMissionProvider } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type { PackagePreset } from '../../types/formula-ui.types';
import type {
  CommandPaletteItem,
  SubscriptionTier,
  WorkspaceShellConfig,
} from '../../types/shell.types';

const DEFAULT_SHELL_CONFIG: WorkspaceShellConfig = {
  workspaceId: 'ws-demo-fnb',
  workspaceName: 'Kopi & Dapur Nusantara',
  packageId: 'pkg.fnb_cafe_growth',
  sectorLabel: 'F&B Outlet Growth',
  subscriptionTier: 'TEAM',
  memberRole: 'OWNER',
  enabledModules: [
    'hr_attendance',
    'hr_payroll',
    'inv_recipe_bom',
    'fin_cashflow',
    'studio_visual',
    'studio_video',
    'studio_audio',
    'growth_promo',
  ],
  user: {
    name: 'Budi Santoso',
    email: 'budi@kopinusantara.id',
    oauthProvider: 'google',
  },
};

const BASE_COMMAND_CATALOG: CommandPaletteItem[] = [
  // Master Formulas
  {
    id: 'cmd-f-clearance',
    kind: 'formula',
    title: 'Jalankan Promo Cuci Gudang Aman',
    subtitle:
      'Kunci diskon aman di atas HPP + cetak broadcast WA & poster promo',
    href: '/mission/growth.clearance_promo_campaign',
    keywords: [
      'promo',
      'cuci gudang',
      'diskon',
      'stok mengendap',
      'clearance',
    ],
    metaTag: '±18 dtk',
    tone: 'coral',
    requiredModules: ['growth_promo'],
    allowedRoles: ['OWNER', 'CREATIVE'],
  },
  {
    id: 'cmd-f-payroll',
    kind: 'formula',
    title: 'Hitung & Siapkan Payroll Bulanan',
    subtitle: 'Tarik absensi, lembur, komisi, dan deteksi anomali gaji',
    href: '/mission/ops.payroll_auto_run',
    keywords: [
      'gaji',
      'payroll',
      'lembur',
      'absensi',
      'slip gaji',
      'karyawan',
    ],
    metaTag: 'Instan',
    tone: 'gold',
    requiredModules: ['hr_payroll'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    id: 'cmd-f-hpp',
    kind: 'formula',
    title: 'Hitung HPP & Harga Jual Anti-Boncos',
    subtitle:
      'Simulasi margin bersih setelah biaya kemasan, overhead & fee kanal',
    href: '/mission/fin.hpp_margin_pricing',
    keywords: ['hpp', 'harga jual', 'margin', 'boncos', 'pricing', 'delivery'],
    metaTag: 'Instan',
    tone: 'mint',
    requiredModules: ['fin_cashflow'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    id: 'cmd-f-cashleak',
    kind: 'formula',
    title: 'Audit Kebocoran Kas & Laba Bersih',
    subtitle: 'Bandingkan pos pengeluaran COA terhadap benchmark industri',
    href: '/mission/fin.cashflow_leak_radar',
    keywords: [
      'kas',
      'bocor',
      'profit',
      'rugi',
      'akuntansi',
      'cashflow',
      'audit',
    ],
    metaTag: '±8 dtk',
    tone: 'mint',
    requiredModules: ['fin_cashflow'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    id: 'cmd-f-image',
    kind: 'formula',
    title: 'Cetak Paket Foto Produk Studio',
    subtitle: 'Hasilkan 3 sudut foto komersial siap unggah dari katalog Anda',
    href: '/mission/studio.commercial_image_pack',
    keywords: [
      'foto',
      'gambar',
      'studio',
      'produk',
      'menu',
      'visual',
      'katalog',
    ],
    metaTag: '±20 dtk',
    tone: 'cyan',
    requiredModules: ['studio_visual'],
    allowedRoles: ['OWNER', 'CREATIVE'],
  },
  {
    id: 'cmd-f-video',
    kind: 'formula',
    title: 'Buat Video Promo Pendek (Reels/TikTok)',
    subtitle: 'Naskah VO, storyboard shot spec, dan klip vertikal 9:16',
    href: '/mission/studio.short_video_director',
    keywords: ['video', 'reels', 'tiktok', 'iklan', 'konten'],
    metaTag: '±35 dtk',
    tone: 'cyan',
    requiredModules: ['studio_video'],
    allowedRoles: ['OWNER', 'CREATIVE'],
  },
  // Entitas Bisnis (Live Snapshot)
  {
    id: 'cmd-e-sku1',
    kind: 'entity',
    title: 'Kopi Susu Botol 1L',
    subtitle: 'Vault Katalog · 42 unit tersisa · Harga Rp85.000',
    href: '/vault?tab=catalog&inspect=sku-01',
    keywords: ['kopi susu', 'botol', 'stok', 'mengendap', 'sku'],
    metaTag: '24 hari mengendap',
    tone: 'coral',
    requiredModules: ['inv_recipe_bom', 'inv_sku'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    id: 'cmd-e-staff1',
    kind: 'entity',
    title: 'Tim Dapur & Barista (5 Staf)',
    subtitle: 'People · 1 keterlambatan hari ini · Lembur +4 jam',
    href: '/people?focus=kitchen',
    keywords: ['dapur', 'barista', 'shift', 'staf', 'tim'],
    metaTag: 'Cek Lembur',
    tone: 'gold',
    requiredModules: ['hr_attendance'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  // Ruang Kerja
  {
    id: 'cmd-s-pulse',
    kind: 'space',
    title: 'Buka Pulse (Ringkasan Hari Ini)',
    subtitle: 'Narasi kondisi bisnis, sinyal prioritas, dan misi terpandu',
    href: '/pulse',
    keywords: ['beranda', 'home', 'pulse', 'ringkasan'],
  },
  {
    id: 'cmd-s-vault',
    kind: 'space',
    title: 'Buka Vault (Buku Kas & Katalog)',
    subtitle: 'Arus kas berjalan, HPP, profit, dan pergerakan stok',
    href: '/vault',
    keywords: ['vault', 'keuangan', 'stok', 'katalog', 'buku kas'],
    requiredModules: ['fin_cashflow'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    id: 'cmd-s-people',
    kind: 'space',
    title: 'Buka People (Tim & Payroll)',
    subtitle: 'Absensi harian, lembur, produktivitas, dan kesiapan gaji',
    href: '/people',
    keywords: ['people', 'tim', 'karyawan', 'hr', 'payroll', 'absensi'],
    requiredModules: ['hr_attendance', 'hr_payroll'],
    allowedRoles: ['OWNER', 'FINANCE'],
  },
  {
    id: 'cmd-s-studio',
    kind: 'space',
    title: 'Buka Studio (Produksi Visual & Kampanye)',
    subtitle: 'Galeri aset brand, paket foto studio, video pendek & 12 formula',
    href: '/studio',
    keywords: ['studio', 'kampanye', 'desain', 'foto', 'video', 'konten'],
    requiredModules: ['studio_visual', 'studio_video', 'growth_promo'],
    allowedRoles: ['OWNER', 'CREATIVE'],
  },
];

/**
 * Canonical loader for GlobalWorkspaceShell config and command index
 * (compatible with future server-side Supabase / Firestore loading).
 */
export async function loadWorkspaceShellData(): Promise<{
  config: WorkspaceShellConfig;
  commandCatalog: CommandPaletteItem[];
}> {
  return {
    config: DEFAULT_SHELL_CONFIG,
    commandCatalog: BASE_COMMAND_CATALOG,
  };
}

function mapPresetToTier(preset: PackagePreset): SubscriptionTier {
  if (preset === 'SOLOPRENEUR') return 'SOLO';
  if (preset === 'SCALE') return 'SCALE';
  return 'TEAM';
}

function resolveModulesForPreset(preset: PackagePreset): string[] {
  if (preset === 'SOLOPRENEUR') {
    return [
      'inv_recipe_bom',
      'inv_sku',
      'fin_cashflow',
      'studio_visual',
      'studio_video',
      'studio_audio',
      'growth_promo',
    ];
  }
  return [
    'hr_attendance',
    'hr_payroll',
    'hr_kpi',
    'inv_recipe_bom',
    'inv_sku',
    'fin_cashflow',
    'studio_visual',
    'studio_video',
    'studio_audio',
    'growth_promo',
  ];
}

interface WorkspaceLayoutProps {
  children: React.ReactNode;
  showShellChrome?: boolean;
  onOpenAccountDrawer?: () => void;
}

interface ServerSessionSnapshot {
  authenticated: boolean;
  user: {
    id: string;
    email: string;
    fullName: string | null;
    oauthProvider: 'google' | 'apple';
    effectiveTier: 'FREE' | 'PRO';
  } | null;
  workspace: {
    id: string;
    name: string;
    sector_label: string;
    package_preset: PackagePreset;
    package_id: string;
    enabled_modules: string[];
    active_branch: string;
    branches: string[];
  } | null;
}

export default function WorkspaceLayout({
  children,
  showShellChrome = true,
  onOpenAccountDrawer,
}: WorkspaceLayoutProps) {
  const { state, pulseSignals, setActiveBranch, applyProvisionedWorkspace } =
    useWorkspaceData();
  const { firebaseUser } = useFirebaseAuth();
  const [serverSession, setServerSession] =
    React.useState<ServerSessionSnapshot | null>(null);

  React.useEffect(() => {
    let active = true;
    void fetch('/api/auth/session', {
      cache: 'no-store',
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerSessionSnapshot | null) => {
        if (!active || !data) return;
        setServerSession(data);
        if (data.workspace) {
          applyProvisionedWorkspace({
            businessName: data.workspace.name,
            sectorLabel: data.workspace.sector_label,
            packagePreset: data.workspace.package_preset,
            minMarginPct: state.benchmarkMarginPct,
            toneOfVoice: state.brandDna.toneOfVoice,
            activeBranch: data.workspace.active_branch,
            branches: data.workspace.branches,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shellConfig = useMemo<WorkspaceShellConfig>(() => {
    const subscriptionTier = mapPresetToTier(state.preset);
    const branches = state.brandDna.branches.map((branchName, index) => ({
      id: branchName,
      name: branchName,
      city: index === 0 ? 'Cabang Utama' : 'Outlet Cabang',
    }));

    const verifiedUser = serverSession?.authenticated ? serverSession.user : null;

    return {
      workspaceId: serverSession?.workspace?.id ?? 'ws-live-cil',
      workspaceName: state.brandDna.businessName,
      packageId:
        serverSession?.workspace?.package_id ??
        (state.preset === 'SOLOPRENEUR'
          ? 'pkg.solo_creator'
          : state.preset === 'SCALE'
            ? 'pkg.multi_branch_scale'
            : 'pkg.fnb_cafe_growth'),
      sectorLabel: state.brandDna.vertical,
      subscriptionTier,
      memberRole: 'OWNER',
      enabledModules:
        serverSession?.workspace?.enabled_modules ??
        resolveModulesForPreset(state.preset),
      user: {
        name:
          verifiedUser?.fullName ||
          firebaseUser?.displayName ||
          verifiedUser?.email?.split('@')[0] ||
          firebaseUser?.email?.split('@')[0] ||
          DEFAULT_SHELL_CONFIG.user.name,
        email:
          verifiedUser?.email ||
          firebaseUser?.email ||
          DEFAULT_SHELL_CONFIG.user.email,
        oauthProvider: verifiedUser?.oauthProvider ?? 'google',
      },
      branches,
    };
  }, [state.brandDna, state.preset, firebaseUser, serverSession]);

  const commandCatalog = useMemo<CommandPaletteItem[]>(() => {
    const slowItems = getSlowMovingItems(state.catalogItems);
    const liveCatalogCommands: CommandPaletteItem[] = slowItems
      .slice(0, 3)
      .map((item) => ({
        id: `cmd-live-sku-${item.id}`,
        kind: 'entity',
        title: item.name,
        subtitle: `Vault Katalog · ${item.stockUnits} unit tersisa · Harga ${formatIdr(item.sellingPrice)}`,
        href: `/vault?tab=catalog&inspect=${encodeURIComponent(item.id)}`,
        keywords: [
          item.name.toLowerCase(),
          item.sku.toLowerCase(),
          'stok',
          'mengendap',
          'sku',
          'katalog',
        ],
        metaTag: `${item.daysIdle} hari mengendap`,
        tone: 'coral',
        requiredModules: ['inv_recipe_bom', 'inv_sku'],
        allowedRoles: ['OWNER', 'FINANCE'],
      }));

    return [...BASE_COMMAND_CATALOG, ...liveCatalogCommands];
  }, [state.catalogItems]);

  if (!showShellChrome) {
    return (
      <AsyncMissionProvider>
        <div className="min-h-screen bg-[#10182D] text-slate-100 antialiased">
          {children}
        </div>
      </AsyncMissionProvider>
    );
  }

  return (
    <GlobalWorkspaceShell
      config={shellConfig}
      commandCatalog={commandCatalog}
      navBadges={{ pulse: pulseSignals.length }}
      onSelectBranch={setActiveBranch}
      onOpenAccountDrawer={onOpenAccountDrawer}
    >
      {children}
    </GlobalWorkspaceShell>
  );
}
