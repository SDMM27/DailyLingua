"use client";

import { useEffect, useRef, useState } from "react";

const PARAM = "vue";

function urlOf(screen: string): string {
  const url = new URL(window.location.href);
  if (screen) url.searchParams.set(PARAM, screen);
  else url.searchParams.delete(PARAM);
  return `${url.pathname}${url.search}`;
}

/**
 * The screens of a page that share what is on it (words, texts): each has its own address (`?vue=`),
 * so that the phone's « back » goes to the previous one, but nothing is loaded again. "" is the
 * page's first screen; `initial` is the one asked for by the address.
 */
export function useScreen(initial: string) {
  const [screen, setScreen] = useState(initial);
  /** Screens opened from here: « back » then goes back in the history instead of leaving the page. */
  const opened = useRef(0);

  useEffect(() => {
    const { pathname } = window.location;
    const follow = () => {
      if (window.location.pathname !== pathname) return;
      opened.current = Math.max(0, opened.current - 1);
      setScreen(new URLSearchParams(window.location.search).get(PARAM) ?? "");
    };
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, []);

  return {
    screen,
    open(next: string) {
      window.history.pushState(null, "", urlOf(next));
      opened.current += 1;
      setScreen(next);
      window.scrollTo?.(0, 0);
    },
    /** To the previous screen; to `parent` when the page was opened on this one. */
    back(parent = "") {
      if (opened.current > 0) return window.history.back();
      window.history.replaceState(null, "", urlOf(parent));
      setScreen(parent);
    },
  };
}
