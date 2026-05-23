import { Locale, DEFAULT_LOCALE, LOCALES } from "./locales";
import { STRINGS } from "./strings";

// Rehydrate locale from localStorage on startup, falling back to DEFAULT_LOCALE
let current: Locale = DEFAULT_LOCALE;
try {
  const cached = localStorage.getItem("vct.locale");
  if (cached && (LOCALES as readonly string[]).includes(cached)) {
    current = cached as Locale;
  }
} catch {
  // Suppress errors if localStorage is disabled in browser sandbox
}

const listeners = new Set<(l: Locale) => void>();

export function getLocale(): Locale {
  return current;
}

export function setLocale(l: Locale): void {
  if (current === l) return;
  current = l;
  
  try {
    localStorage.setItem("vct.locale", l);
  } catch {
    // Suppress
  }

  // Notify listeners
  listeners.forEach((listener) => {
    try {
      listener(l);
    } catch (e) {
      console.error("[i18n] Listener callback failed:", e);
    }
  });
}

export function onLocaleChange(fn: (l: Locale) => void): () => void {
  listeners.add(fn);
  // Return cleanup function to unsubscribe
  return () => {
    listeners.delete(fn);
  };
}

const warnedKeys = new Set<string>();

export function t(key: string): string {
  const currentDict = STRINGS[current];
  if (currentDict && currentDict[key] !== undefined) {
    return currentDict[key]!;
  }

  // Fallback to en-US dictionary
  const enDict = STRINGS["en-US"];
  if (enDict && enDict[key] !== undefined) {
    return enDict[key]!;
  }

  // Console.warn once per missing key
  if (!warnedKeys.has(key)) {
    warnedKeys.add(key);
    console.warn(`[i18n] Missing translation key: "${key}"`);
  }

  return key;
}
