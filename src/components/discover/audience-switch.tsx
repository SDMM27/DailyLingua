"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * « Je débute / Je suis avancé » on the public page: two panels behind one switch. The beginner's is
 * selected first, so that nobody starts by reading about content they cannot follow yet.
 */
export function AudienceSwitch({ beginner, advanced }: { beginner: ReactNode; advanced: ReactNode }) {
  const id = useId();
  const [selected, setSelected] = useState<"beginner" | "advanced">("beginner");
  const tabs = [
    { key: "beginner", label: "Je débute", panel: beginner },
    { key: "advanced", label: "Je suis avancé", panel: advanced },
  ] as const;

  return (
    <div>
      <div role="tablist" aria-label="Ton niveau" className="grid grid-cols-2 gap-1 rounded-full bg-surface-sunk p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`${id}-${tab.key}-tab`}
            aria-selected={selected === tab.key}
            aria-controls={`${id}-${tab.key}`}
            onClick={() => setSelected(tab.key)}
            className={`min-h-11 rounded-full px-3 text-sm font-semibold transition-colors ${
              selected === tab.key ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.key}
          role="tabpanel"
          id={`${id}-${tab.key}`}
          aria-labelledby={`${id}-${tab.key}-tab`}
          hidden={selected !== tab.key}
          className="mt-6"
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
