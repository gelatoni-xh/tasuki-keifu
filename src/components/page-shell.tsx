import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import type { Locale } from "@/lib/i18n";

type PageShellProps = {
  locale: Locale;
  path: string;
  children: ReactNode;
  jsonLd?: unknown | unknown[];
  mainClassName?: string;
};

export function PageShell({
  locale,
  path,
  children,
  jsonLd,
  mainClassName = "mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6",
}: PageShellProps) {
  const scripts = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      {scripts.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
        />
      ))}
      <SiteHeader locale={locale} path={path} />
      <main className={mainClassName}>{children}</main>
    </div>
  );
}
