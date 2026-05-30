"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { translations, type Lang, type T } from "@/lib/i18n";

// ── Dark mode ────────────────────────────────────────────────────────────────

interface DarkModeCtx {
  dark: boolean;
  toggle: () => void;
}

const DarkModeContext = createContext<DarkModeCtx>({ dark: false, toggle: () => {} });
export const useDarkMode = () => useContext(DarkModeContext);

// ── Language ─────────────────────────────────────────────────────────────────

interface LangCtx {
  lang: Lang;
  t: T;
  toggleLang: () => void;
}

const LangContext = createContext<LangCtx>({
  lang: "en",
  t: translations.en,
  toggleLang: () => {},
});
export const useLang = () => useContext(LangContext);

// ── Root provider ─────────────────────────────────────────────────────────────

export default function Providers({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [mounted, setMounted] = useState(false);

  // Read stored prefs once on mount
  useEffect(() => {
    const storedDark = localStorage.getItem("theme") === "dark";
    const storedLang = localStorage.getItem("lang") as Lang | null;
    setDark(storedDark);
    if (storedLang === "es") setLang("es");
    setMounted(true);
  }, []);

  // Apply data-theme attribute to <html> — this drives all dark: classes
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark, mounted]);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem("lang", lang);
  }, [lang, mounted]);

  const toggle = useCallback(() => setDark((d) => !d), []);
  const toggleLang = useCallback(() => setLang((l) => (l === "en" ? "es" : "en")), []);

  return (
    <DarkModeContext.Provider value={{ dark, toggle }}>
      <LangContext.Provider value={{ lang, t: translations[lang], toggleLang }}>
        {children}
      </LangContext.Provider>
    </DarkModeContext.Provider>
  );
}
