"use client";

import type { Lang } from "@/lib/i18n";
import { aboutFlowSteps } from "@/lib/about-content";

interface Props {
  lang: Lang;
}

export default function AboutFlowDiagram({ lang }: Props) {
  const steps = aboutFlowSteps[lang];

  return (
    <div className="my-8" role="img" aria-label={steps.ariaLabel}>
      <div className="hidden md:flex items-stretch gap-0">
        {steps.nodes.map((node, i) => (
          <div key={node.id} className="flex items-center flex-1 min-w-0">
            <div
              className={`flex-1 p-4 border text-center min-h-[7rem] flex flex-col justify-center ${
                node.highlight
                  ? "bg-violet-50 dark:bg-violet-950/40 border-violet-300 dark:border-violet-700"
                  : "bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700"
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                {node.step}
              </span>
              <span className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-snug">
                {node.title}
              </span>
              <span className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">
                {node.caption}
              </span>
            </div>
            {i < steps.nodes.length - 1 && (
              <div className="shrink-0 px-1 text-gray-400 dark:text-gray-500 text-lg" aria-hidden>
                →
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="md:hidden space-y-2">
        {steps.nodes.map((node, i) => (
          <div key={node.id}>
            <div
              className={`p-4 border ${
                node.highlight
                  ? "bg-violet-50 dark:bg-violet-950/40 border-violet-300 dark:border-violet-700"
                  : "bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700"
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {node.step}
              </span>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 mt-1">{node.title}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{node.caption}</p>
            </div>
            {i < steps.nodes.length - 1 && (
              <div className="text-center text-gray-400 py-1" aria-hidden>
                ↓
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-center text-gray-500 dark:text-gray-400 italic">{steps.footnote}</p>
    </div>
  );
}
