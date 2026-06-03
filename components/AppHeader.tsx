"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDarkMode, useLang } from "@/components/Providers";

function SunIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  );
}

export default function AppHeader() {
  const { dark, toggle: toggleDark } = useDarkMode();
  const { t, toggleLang } = useLang();
  const pathname = usePathname();
  const onAbout = pathname === "/about";

  const navLink =
    "px-3 py-1.5 text-sm font-medium border transition-colors";
  const navActive =
    "bg-blue-600 text-white border-blue-600";
  const navIdle =
    "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700";

  return (
    <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-sm">
      <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <Link href="/" className="text-xl font-bold text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
            {t.appTitle}
          </Link>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/"
            className={`${navLink} ${!onAbout ? navActive : navIdle}`}
          >
            {t.navSearch}
          </Link>
          <Link
            href="/about"
            className={`${navLink} ${onAbout ? navActive : navIdle}`}
          >
            {t.navAbout}
          </Link>
          <button
            type="button"
            onClick={toggleLang}
            className={`${navLink} ${navIdle}`}
            title="Toggle language"
          >
            {t.language}
          </button>
          <button
            type="button"
            onClick={toggleDark}
            className={`p-1.5 ${navLink} ${navIdle}`}
            title="Toggle dark mode"
          >
            {dark ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </div>
    </header>
  );
}
