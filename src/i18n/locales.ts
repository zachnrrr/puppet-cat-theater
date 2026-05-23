export const LOCALES = ["en-US", "id-ID"] as const;
export type Locale = typeof LOCALES[number];
export const LOCALE_LABELS: Record<Locale, string> = {
  "en-US": "English",
  "id-ID": "Bahasa Indonesia",
};
export const DEFAULT_LOCALE: Locale =
  (import.meta.env.VITE_DEFAULT_LOCALE as Locale) ?? "en-US";
