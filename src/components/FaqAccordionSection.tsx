import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  FaqCategory,
} from '../data/phase3Data';
import { buildFaqPageJsonLd, filterFaqItems } from '../utils/phase3Helpers';

const FAQ_SCHEMA_SCRIPT_ID = 'cil-faq-jsonld';

export function FaqAccordionSection() {
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('all');
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  const visibleFaqs = filterFaqItems(selectedCategory);

  useEffect(() => {
    const existing = document.getElementById(FAQ_SCHEMA_SCRIPT_ID);
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.id = FAQ_SCHEMA_SCRIPT_ID;
    script.type = 'application/ld+json';
    script.text = JSON.stringify(buildFaqPageJsonLd(FAQ_ITEMS));
    document.head.appendChild(script);

    return () => {
      const target = document.getElementById(FAQ_SCHEMA_SCRIPT_ID);
      if (target) {
        target.remove();
      }
    };
  }, []);

  const handleCategoryChange = (category: FaqCategory) => {
    setSelectedCategory(category);
    const nextList = filterFaqItems(category);
    if (!nextList.some((item) => item.id === openId)) {
      setOpenId(nextList[0]?.id ?? null);
    }
  };

  const handleToggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-section-heading"
      className="relative mx-auto w-full max-w-[1160px] scroll-mt-20 border-t border-[rgba(168,240,214,0.12)] px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
        {/* Left Sticky Intro & Category Filter Pills */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
          <p className="text-xs font-medium tracking-[0.06em] text-[#A8F0D6]">
            Pertanyaan Umum &amp; Kebijakan
          </p>
          <h2
            id="faq-section-heading"
            className="font-display-editorial mt-3 text-[2rem] font-medium leading-[1.1] text-[#F4F7FB] sm:text-[3rem] [text-wrap:balance]"
          >
            Kejelasan Penuh Sebelum{' '}
            <span className="italic text-[#8FEAFF]">Anda Memulai.</span>
          </h2>
          <p className="mt-4 max-w-[440px] text-[15px] leading-[1.68] text-[#A8B5CF] sm:text-base">
            Ringkasan transparan mengenai ledger kredit Dual-Bucket, bobot
            engine, mekanisme auto-refund, dan perlindungan data UU PDP No.
            27/2022.
          </p>

          {/* Category Filter Buttons */}
          <div
            role="tablist"
            aria-label="Filter kategori FAQ"
            className="mt-7 flex flex-wrap gap-2"
          >
            {FAQ_CATEGORIES.map((category) => {
              const active = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleCategoryChange(category.id)}
                  className={`min-h-[38px] rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[rgba(168,240,214,0.45)] bg-[#A8F0D6] text-[#10182D] font-semibold'
                      : 'border-[rgba(168,240,214,0.14)] bg-[#15203B]/55 text-[#A8B5CF] hover:border-[rgba(168,240,214,0.3)] hover:text-[#F4F7FB]'
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Borderless Hairline Accordion List */}
        <div className="lg:col-span-7">
          <div
            data-testid="faq-accordion-list"
            className="divide-y divide-[rgba(168,240,214,0.12)] border-y border-[rgba(168,240,214,0.12)]"
          >
            <AnimatePresence initial={false} mode="popLayout">
              {visibleFaqs.map((item) => {
                const isOpen = openId === item.id;
                const panelId = `faq-panel-${item.id}`;
                const triggerId = `faq-trigger-${item.id}`;

                return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="py-5 sm:py-6"
                  >
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => handleToggle(item.id)}
                      className="group flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-medium tracking-[0.04em] text-[#8B9BB8]">
                          {item.category}
                        </span>
                        <h3 className="mt-1 text-[16px] sm:text-[17px] font-medium leading-snug text-[#F4F7FB] group-hover:text-[#A8F0D6] transition-colors">
                          {item.question}
                        </h3>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-200 ${
                          isOpen
                            ? 'border-[rgba(168,240,214,0.35)] bg-[#A8F0D6]/12 text-[#A8F0D6] rotate-180'
                            : 'border-[rgba(168,240,214,0.14)] bg-[#15203B]/55 text-[#A8B5CF] group-hover:text-[#F4F7FB]'
                        }`}
                      >
                        {isOpen ? (
                          <Minus className="h-4 w-4" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{
                            duration: 0.2,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="overflow-hidden"
                        >
                          <p className="pt-3.5 pr-6 text-sm leading-[1.72] text-[#A8B5CF] sm:text-[14.5px]">
                            {item.answer}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
