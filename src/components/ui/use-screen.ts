"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";

const PARAM = "vue";
/** `pushState` tells nobody: the screens of the page listen to this. */
const CHANGED = "dl:screen";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

const current = () => new URLSearchParams(window.location.search).get(PARAM) ?? "";

function urlOf(screen: string): string {
  const url = new URL(window.location.href);
  if (screen) url.searchParams.set(PARAM, screen);
  else url.searchParams.delete(PARAM);
  return `${url.pathname}${url.search}`;
}

/**
 * The screens of a page that share what is on it (words, texts): each has its own address (`?vue=`),
 * so that the phone's « back » goes to the previous one, but nothing is loaded again. The address is
 * the only source: coming back to the page from elsewhere shows the screen it names. "" is the
 * page's first screen; `initial` is the one asked for, as the server knows it.
 */
export function useScreen(initial: string) {
  const screen = useSyncExternalStore(subscribe, current, () => initial);
  /** Screens opened from here: « back » then goes back in the history instead of leaving the page. */
  const opened = useRef(0);

  const open = useCallback((next: string) => {
    window.history.pushState(null, "", urlOf(next));
    opened.current += 1;
    window.dispatchEvent(new Event(CHANGED));
    window.scrollTo(0, 0);
  }, []);

  /** To the previous screen; to `parent` when the page was opened on this one. */
  const back = useCallback((parent = "") => {
    if (opened.current > 0) {
      opened.current -= 1;
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", urlOf(parent));
    window.dispatchEvent(new Event(CHANGED));
  }, []);

  return { screen, open, back };
}
