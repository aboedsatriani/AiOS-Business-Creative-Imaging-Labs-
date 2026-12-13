import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, ShieldCheck, X } from 'lucide-react';
import {
  BillingCycle,
  CurrencyCode,
  PRICING_TIERS,
  PricingTier,
  TOPUP_PACKS,
  TopUpPack,
} from '../data/phase2Registry';
import { getTierDisplayPrice } from '../utils/phase2Helpers';

interface SelectedBillingIntent {
  title: string;
  priceLabel: string;
  detail: string;
}

export function DualBucketPricingSection() {
  const [currency, setCurrency] = useState<CurrencyCode>('IDR');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [selectedIntent, setSelectedIntent] =
    useState<SelectedBillingIntent | null>(null);

  const handleSelectTier = (tier: PricingTier) => {
    const summary = getTierDisplayPrice(tier, currency, billingCycle);
    setSelectedIntent({
      title: `Paket ${tier.name} dipilih`,
      priceLabel: `${summary.formattedActive} ${summary.billingCaption}`,
      detail: `${tier.creditsLabel} · ${tier.seatsLabel} · Kantong 1 dipakai duluan, pembatalan 1-klik kapan saja.`,
    });
  };

  const handleSelectTopUp = (pack: TopUpPack) => {
    setSelectedIntent({
      title: `${pack.name} (${pack.creditsLabel}) dipilih`,
      priceLabel: `${pack.prices[currency]} (sekali bayar)`,
      detail: `Masuk ke Kantong 2 (Additional Top-Up Credits) · Rollover selamanya dan tidak pernah hangus meski langganan dijeda.`,
    });
  };

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="relative mx-auto w-full max-w-[1160px] scroll-mt-20 border-t border-[rgba(168,240,214,0.12)] px-5 py-20 sm:px-8 sm:py-28"
    >
      {/* Dual-Bucket & Multi-Tenant Teams Anchor Block */}
      <div id="workspace-teams" className="scroll-mt-24">
        <div className="mx-auto max-w-[780px] text-center">
          <p className="text-xs font-medium tracking-[0.06em] text-[#A8F0D6]">
            Teams, UMKM &amp; Harga Transparan
          </p>
          <h2
            id="pricing-heading"
            className="font-display-editorial mt-3 text-[2rem] font-medium leading-[1.1] text-[#F4F7FB] sm:text-[3.1rem] [text-wrap:balance]"
          >
            Arsitektur Kredit{' '}
            <span className="italic text-[#F2C16B]">Dual-Bucket</span> untuk
            Kreator, UMKM &amp; Agensi.
          </h2>
          <p className="mx-auto mt-4 max-w-[640px] text-[15px] leading-[1.68] text-[#A8B5CF] sm:text-base">
            Tanpa jebakan kredit hangus. Saldo langganan dan saldo top-up
            dipisahkan secara eksplisit agar anggaran tim tetap terprediksi di
            setiap kampanye.
          </p>
        </div>

        {/* Explicit 2-Column Dual-Bucket Explainer Strip */}
        <div className="mx-auto mt-10 max-w-[980px] border-y border-[rgba(168,240,214,0.12)] py-7 sm:mt-12">
          <div className="grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-0 md:divide-x md:divide-[rgba(168,240,214,0.12)]">
            <div className="md:pr-8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-[0.05em] text-[#A8F0D6]">
                  Kantong 1 · Subscription Credits
                </span>
                <span className="text-[11.5px] font-medium text-[#8B9BB8]">
                  Prioritas pakai pertama
                </span>
              </div>
              <h3 className="font-display-editorial mt-2 text-[23px] font-semibold text-[#F4F7FB]">
                Kuota Bulanan Aktif untuk Produksi Rutin
              </h3>
              <p className="mt-2 text-sm leading-[1.68] text-[#A8B5CF]">
                Selalu dipakai duluan setiap siklus tagihan berjalan. Cocok
                untuk ritme produksi harian tim &amp; katalog UMKM, lengkap
                dengan auto-refund instan jika hasil terblokir moderasi.
              </p>
            </div>

            <div className="md:pl-8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-[0.05em] text-[#F2C16B]">
                  Kantong 2 · Additional Top-Up Credits
                </span>
                <span className="text-[11.5px] font-medium text-[#8B9BB8]">
                  Rollover selamanya
                </span>
              </div>
              <h3 className="font-display-editorial mt-2 text-[23px] font-semibold text-[#F4F7FB]">
                Saldo Cadangan Permanen, Tidak Pernah Hangus
              </h3>
              <p className="mt-2 text-sm leading-[1.68] text-[#A8B5CF]">
                Hanya terpakai ketika Kantong 1 habis. Tetap tersimpan utuh di
                workspace Anda selamanya — bahkan ketika paket langganan bulanan
                sedang dijeda atau diturunkan.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Currency (IDR / USD) + Billing Cycle (Monthly / Yearly -15%) Toggles */}
      <div className="mt-10 flex flex-col items-center justify-center gap-3.5 sm:mt-12 sm:flex-row sm:gap-5">
        {/* Currency Toggle */}
        <div
          role="group"
          aria-label="Pilih mata uang"
          className="inline-flex items-center gap-1 rounded-full border border-[rgba(168,240,214,0.14)] bg-[#15203B]/70 p-1"
        >
          {(['IDR', 'USD'] as const).map((code) => {
            const active = currency === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => setCurrency(code)}
                className={`min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#A8F0D6] text-[#10182D]'
                    : 'text-[#A8B5CF] hover:text-[#F4F7FB]'
                }`}
              >
                {code === 'IDR' ? 'IDR (Rp)' : 'USD ($)'}
              </button>
            );
          })}
        </div>

        {/* Billing Cycle Toggle */}
        <div
          role="group"
          aria-label="Pilih siklus tagihan"
          className="inline-flex items-center gap-1 rounded-full border border-[rgba(168,240,214,0.14)] bg-[#15203B]/70 p-1"
        >
          <button
            type="button"
            aria-pressed={billingCycle === 'monthly'}
            onClick={() => setBillingCycle('monthly')}
            className={`min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              billingCycle === 'monthly'
                ? 'bg-[#1B294A] text-[#F4F7FB] border border-[rgba(168,240,214,0.28)]'
                : 'border border-transparent text-[#A8B5CF] hover:text-[#F4F7FB]'
            }`}
          >
            Bulanan
          </button>
          <button
            type="button"
            aria-pressed={billingCycle === 'yearly'}
            onClick={() => setBillingCycle('yearly')}
            className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              billingCycle === 'yearly'
                ? 'bg-[#1B294A] text-[#A8F0D6] border border-[rgba(168,240,214,0.32)]'
                : 'border border-transparent text-[#A8B5CF] hover:text-[#F4F7FB]'
            }`}
          >
            <span>Tahunan</span>
            <span className="tabular-nums text-[11px] font-semibold text-[#F2C16B]">
              Hemat 15%
            </span>
          </button>
        </div>
      </div>

      {/* Inline Selection Confirmation Notice */}
      <AnimatePresence>
        {selectedIntent && (
          <motion.div
            role="status"
            aria-live="polite"
            data-testid="pricing-selection-banner"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="mx-auto mt-6 flex max-w-[980px] flex-col justify-between gap-2 rounded-xl border border-[rgba(168,240,214,0.26)] bg-[#15203B]/85 px-4 py-3 text-xs sm:flex-row sm:items-center sm:px-5"
          >
            <div className="space-y-0.5">
              <p className="font-semibold text-[#A8F0D6]">
                {selectedIntent.title} —{' '}
                <span className="tabular-nums text-[#F4F7FB]">
                  {selectedIntent.priceLabel}
                </span>
              </p>
              <p className="text-[#A8B5CF]">{selectedIntent.detail}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedIntent(null)}
              aria-label="Tutup ringkasan pilihan paket"
              className="flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg text-[#A8B5CF] hover:text-[#F4F7FB] sm:self-center cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3 Pricing Tier Cards */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {PRICING_TIERS.map((tier) => {
          const priceSummary = getTierDisplayPrice(tier, currency, billingCycle);
          return (
            <article
              key={tier.id}
              data-testid={`pricing-card-${tier.id}`}
              className={`flex flex-col justify-between rounded-2xl p-6 sm:p-7 transition-colors ${
                tier.highlighted
                  ? 'border border-[rgba(168,240,214,0.36)] bg-[#15203B]/88 shadow-[0_24px_70px_-28px_rgba(4,9,22,0.85)]'
                  : 'border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45'
              }`}
            >
              <div>
                {/* Segment / Highlight Kicker */}
                <div className="min-h-[22px]">
                  <span
                    className={`text-[11.5px] font-semibold tracking-[0.03em] ${
                      tier.highlighted ? 'text-[#A8F0D6]' : 'text-[#8B9BB8]'
                    }`}
                  >
                    {tier.segment}
                  </span>
                </div>
                <h3 className="font-display-editorial mt-1.5 text-[28px] font-semibold leading-tight text-[#F4F7FB]">
                  {tier.name}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-[#A8B5CF]">
                  {tier.tagline}
                </p>

                {/* Price Display */}
                <div className="mt-6 border-t border-[rgba(168,240,214,0.10)] pt-5">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span
                      data-testid={`price-value-${tier.id}`}
                      className="tabular-nums text-[32px] font-bold tracking-tight text-[#F4F7FB] leading-none"
                    >
                      {priceSummary.formattedActive}
                    </span>
                    {priceSummary.formattedMonthlyReference && (
                      <span className="tabular-nums text-sm text-[#8B9BB8] line-through">
                        {priceSummary.formattedMonthlyReference}
                      </span>
                    )}
                  </div>
                  <p
                    data-testid={`price-caption-${tier.id}`}
                    className="tabular-nums mt-1.5 text-xs text-[#8B9BB8]"
                  >
                    {priceSummary.billingCaption}
                  </p>

                  {/* Credit Quota + Seat Capacity Metadata */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="tabular-nums font-semibold text-[#F2C16B]">
                      {tier.creditsLabel}
                    </span>
                    <span aria-hidden="true" className="text-[#6F7F9E]">
                      ·
                    </span>
                    <span className="font-medium text-[#F4F7FB]">
                      {tier.seatsLabel}
                    </span>
                  </div>
                </div>

                {/* Transparent Feature List */}
                <ul className="mt-6 space-y-3 border-t border-[rgba(168,240,214,0.10)] pt-5">
                  {tier.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-[#A8B5CF]"
                    >
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#A8F0D6]"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Tier Action Button */}
              <button
                type="button"
                onClick={() => handleSelectTier(tier)}
                className={`mt-8 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                  tier.highlighted
                    ? 'bg-[#A8F0D6] hover:bg-[#8FEAFF] text-[#10182D]'
                    : 'border border-[rgba(168,240,214,0.22)] bg-[#10182D]/60 text-[#F4F7FB] hover:border-[#A8F0D6] hover:text-[#A8F0D6]'
                }`}
              >
                <span>{tier.ctaLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </article>
          );
        })}
      </div>

      {/* Permanent Rollover Top-Up Credit Packs Strip */}
      <div className="mt-14 border-t border-[rgba(168,240,214,0.12)] pt-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.05em] text-[#F2C16B]">
              Kantong 2 · Additional Top-Up Credits
            </p>
            <h3 className="font-display-editorial mt-1 text-[26px] font-semibold text-[#F4F7FB]">
              Tambah Kredit Permanen Kapan Saja
            </h3>
          </div>
          <p className="text-xs text-[#A8B5CF]">
            Rollover selamanya · Tidak pernah hangus · Pembayaran{' '}
            {currency === 'IDR' ? 'QRIS, VA & e-Wallet' : 'Kartu Global (USD)'}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {TOPUP_PACKS.map((pack) => (
            <div
              key={pack.id}
              data-testid={`topup-pack-${pack.id}`}
              className="flex flex-col justify-between rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/40 p-5 transition-colors hover:border-[rgba(242,193,107,0.34)] hover:bg-[#15203B]/68"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A8B5CF]">
                    {pack.name}
                  </p>
                  <p className="tabular-nums mt-0.5 text-lg font-semibold text-[#F2C16B]">
                    {pack.creditsLabel}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#A8B5CF]">
                    {pack.note}
                  </p>
                </div>
                <span
                  data-testid={`topup-price-${pack.id}`}
                  className="tabular-nums text-lg font-bold text-[#F4F7FB] whitespace-nowrap shrink-0"
                >
                  {pack.prices[currency]}
                </span>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-[rgba(168,240,214,0.08)] pt-3.5">
                <span className="text-[11.5px] text-[#8B9BB8]">
                  Rollover permanen
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectTopUp(pack)}
                  className="text-xs font-semibold text-[#A8F0D6] hover:text-[#8FEAFF] transition-colors cursor-pointer"
                >
                  Pilih Top-Up
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Compliance & Anti-Dark-Pattern Footer Note */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-center text-xs text-[#8B9BB8]">
          <span className="inline-flex items-center gap-1.5 text-[#A8B5CF]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#A8F0D6]" aria-hidden="true" />
            <span>Isolasi data workspace patuh UU PDP No. 27/2022</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Pembatalan 1-klik tanpa telepon retensi</span>
          <span aria-hidden="true">·</span>
          <span>Auto-refund kredit instan saat terblokir moderasi</span>
        </div>
      </div>
    </section>
  );
}
