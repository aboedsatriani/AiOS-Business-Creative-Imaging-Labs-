import {
  BillingCycle,
  CurrencyCode,
  MODEL_REGISTRY,
  ModelRegistryFilter,
  PricingTier,
  RegistryModelItem,
} from '../data/phase2Registry';

export function filterRegistryModels(
  filter: ModelRegistryFilter,
): RegistryModelItem[] {
  if (filter === 'all') {
    return [...MODEL_REGISTRY];
  }
  return MODEL_REGISTRY.filter((item) => item.category === filter);
}

export function clampSliderPercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 50;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export interface TierPriceSummary {
  formattedActive: string;
  formattedMonthlyReference: string | null;
  billingCaption: string;
}

export function getTierDisplayPrice(
  tier: PricingTier,
  currency: CurrencyCode,
  cycle: BillingCycle,
): TierPriceSummary {
  const bucket = tier.prices[currency];
  if (cycle === 'yearly') {
    return {
      formattedActive: bucket.yearly,
      formattedMonthlyReference: bucket.monthly,
      billingCaption: bucket.yearlyNote,
    };
  }

  return {
    formattedActive: bucket.monthly,
    formattedMonthlyReference: null,
    billingCaption: bucket.monthlyCaption,
  };
}
