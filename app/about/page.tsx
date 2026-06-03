"use client";

import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import AboutFlowDiagram from "@/components/AboutFlowDiagram";
import { useLang } from "@/components/Providers";
import { aboutContent } from "@/lib/about-content";

export default function AboutPage() {
  const { lang } = useLang();
  const content = aboutContent[lang];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <AppHeader />

      <main className="max-w-3xl mx-auto px-4 py-8 pb-16">
        <article className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-sm p-6 md:p-10">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            {content.pageTitle}
          </h1>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed mb-8">
            {content.lead}
          </p>

          <div className="rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/80 dark:bg-violet-950/30 p-5 mb-10">
            <h2 className="text-sm font-bold uppercase tracking-wider text-violet-800 dark:text-violet-300 mb-2">
              {content.aiCalloutTitle}
            </h2>
            {content.aiCalloutBody.map((p) => (
              <p key={p} className="text-sm text-violet-950 dark:text-violet-100 leading-relaxed">
                {p}
              </p>
            ))}
          </div>

          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
            {content.diagramTitle}
          </h2>
          <AboutFlowDiagram lang={lang} />

          {content.sections.map((section) => (
            <section key={section.id} id={section.id} className="mb-10 last:mb-0">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3 border-b border-gray-200 dark:border-gray-700 pb-2">
                {section.title}
              </h2>
              {section.paragraphs.map((p) => (
                <p
                  key={p.slice(0, 40)}
                  className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed mb-3"
                >
                  {p}
                </p>
              ))}
              {section.bullets && (
                <ul className="list-disc pl-5 space-y-2 text-sm text-gray-700 dark:text-gray-300">
                  {section.bullets.map((b) => (
                    <li key={b.slice(0, 40)} className="leading-relaxed">
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="mt-10 pt-6 border-t border-gray-200 dark:border-gray-700">
            <Link
              href="/"
              className="inline-block px-6 py-2.5 bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              {content.ctaSearch}
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
