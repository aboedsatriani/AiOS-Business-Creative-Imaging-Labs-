import {
  FAQ_ITEMS,
  FaqCategory,
  FaqItem,
  LEGAL_DOCS,
  LegalDocId,
  LegalDocument,
  SEO_TOOL_PAGES,
  SeoToolPage,
} from '../data/phase3Data';

export type AppHashRoute =
  | { view: 'home'; anchorId?: string }
  | { view: 'tool'; slug: string; tool: SeoToolPage };

export function buildToolHash(slug: string): string {
  return `#/tools/${slug}`;
}

export function getSeoToolBySlug(slug: string): SeoToolPage | undefined {
  return SEO_TOOL_PAGES.find((item) => item.slug === slug);
}

export function getAllToolStaticParams(): Array<{ slug: string }> {
  return SEO_TOOL_PAGES.map((item) => ({ slug: item.slug }));
}

export function getOtherSeoTools(currentSlug: string): SeoToolPage[] {
  return SEO_TOOL_PAGES.filter((item) => item.slug !== currentSlug);
}

export function parseHashRoute(hash: string): AppHashRoute {
  const normalized = (hash || '').trim();

  if (normalized.startsWith('#/tools/')) {
    const rawSlug = normalized.slice('#/tools/'.length).split(/[?#]/)[0].trim();
    const matchedTool = getSeoToolBySlug(rawSlug);
    if (matchedTool) {
      return { view: 'tool', slug: matchedTool.slug, tool: matchedTool };
    }
  }

  if (
    normalized.startsWith('#') &&
    !normalized.startsWith('#/') &&
    normalized.length > 1
  ) {
    return { view: 'home', anchorId: normalized.slice(1) };
  }

  return { view: 'home' };
}

export function filterFaqItems(category: FaqCategory): FaqItem[] {
  if (category === 'all') {
    return [...FAQ_ITEMS];
  }
  return FAQ_ITEMS.filter((item) => item.category === category);
}

export function getLegalDocument(id: LegalDocId): LegalDocument {
  return LEGAL_DOCS.find((doc) => doc.id === id) ?? LEGAL_DOCS[0];
}

export function buildFaqPageJsonLd(items: readonly FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function buildSoftwareAppJsonLd(tool: SeoToolPage) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${tool.engineName} — Creative Imaging Labs™`,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
    description: tool.metaDescription,
    url: `https://creativeimaginglabs.com/#/tools/${tool.slug}`,
    offers: {
      '@type': 'Offer',
      price: '3',
      priceCurrency: 'USD',
      description: `${tool.creditDisplay} · Tersedia mulai paket Starter Micro ($3 / Rp48.000 per bulan)`,
    },
  };
}
