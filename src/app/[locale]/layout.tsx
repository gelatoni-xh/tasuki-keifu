import { FeedbackWidget } from "@/components/feedback-widget";
import { HtmlLangSync } from "@/components/html-lang-sync";
import { isLocale } from "@/lib/i18n";
import { htmlLangMap } from "@/lib/site";

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<unknown>;
};

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const resolved = (await params) as { locale?: string };
  const locale = resolved.locale;
  const validLocale = locale && isLocale(locale) ? locale : null;

  return (
    <>
      {validLocale && <HtmlLangSync lang={htmlLangMap[validLocale]} />}
      {children}
      {validLocale && <FeedbackWidget locale={validLocale} />}
    </>
  );
}
