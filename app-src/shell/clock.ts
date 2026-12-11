/* The clock of the page: when to look at the time again. The app keeps running for days in an open window or in a
   tab of a phone. Without another look, what day it is, and how long a certificate has left, would stay as they were
   when the app or the page was opened. */
import { useEffect, useState } from "react";

/** Calls look once a minute, and at once when the window or the tab is shown again: a phone stops the timers of a
    tab it has put away, and a browser can bring a page back from its page cache just as it was left. Returns the
    function that ends it. */
export function onLook(look: () => void): () => void {
  const shown = () => { if (document.visibilityState === "visible") look(); };
  const timer = window.setInterval(look, 60_000);
  document.addEventListener("visibilitychange", shown);
  window.addEventListener("focus", look);
  window.addEventListener("pageshow", look);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", shown);
    window.removeEventListener("focus", look);
    window.removeEventListener("pageshow", look);
  };
}

/** The present moment, for a page that measures from it. It is taken anew at every look, so a page that stays open
    counts from now and not from the moment it was opened. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => onLook(() => setNow(Date.now())), []);
  return now;
}
