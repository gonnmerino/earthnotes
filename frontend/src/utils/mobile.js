import {useSyncExternalStore} from "react";

const DESKTOP_QUERY = "(min-width: 64rem)";
const KEYBOARD_MIN_PX = 80;

export const isMobileNow = () => !window.matchMedia(DESKTOP_QUERY).matches;

const keyboardInset = () => {
  const viewport = window.visualViewport;
  if (!viewport || viewport.scale > 1.01) return 0;
  const inset = Math.round(window.innerHeight - viewport.height - viewport.offsetTop);
  return inset > KEYBOARD_MIN_PX ? inset : 0;
};

const subscribeViewport = (callback) => {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  viewport.addEventListener("resize", callback);
  viewport.addEventListener("scroll", callback);
  return () => {
    viewport.removeEventListener("resize", callback);
    viewport.removeEventListener("scroll", callback);
  };
};

export const useKeyboardInset = () => useSyncExternalStore(subscribeViewport, keyboardInset);
