"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GLOD_EASE } from "@/components/motion/primitives";

type FaqItem = { question: string; answer: string };

export function FaqAccordion({ items }: { items: readonly FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="glod-faq-list">
      {items.map(({ question, answer }, index) => {
        const open = openIndex === index;
        const panelId = `glod-faq-panel-${index}`;
        const triggerId = `glod-faq-trigger-${index}`;
        return (
          <div key={question} className="glod-faq-item" data-open={open}>
            <h3>
              <button
                id={triggerId}
                type="button"
                className="glod-faq-trigger"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
              >
                <span>{question}</span>
                <span className="glod-faq-plus" aria-hidden="true">
                  <span />
                  <span />
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {open ? (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className="glod-faq-panel"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: GLOD_EASE }}
                >
                  <p>{answer}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
