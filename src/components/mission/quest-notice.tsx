import type { ReactNode } from "react";
import type { Language } from "@/lib/schemas/common";
import { QuestFrame } from "./quest-frame";

/** A quest screen with only something to say: nothing to do today, or still being written. */
export function QuestNotice({ language, title, children, action }: { language: Language; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <QuestFrame language={language} footer={action}>
      <div role="status" aria-live="polite" className="my-auto pb-10 text-center">
        <h1 className="font-serif text-2xl leading-tight font-semibold text-balance">{title}</h1>
        {children && <div className="mt-3 text-[15px] leading-relaxed text-ink-soft">{children}</div>}
      </div>
    </QuestFrame>
  );
}
