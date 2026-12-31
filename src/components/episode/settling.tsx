"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

/** What has just appeared does not take a tap at once: the second tap of a quick double one would press it. */
export function Settling({ className, style, children }: { className: string; style?: CSSProperties; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={`${className} ${ready ? "" : "pointer-events-none"}`} style={style}>
      {children}
    </div>
  );
}
