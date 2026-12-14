import { FeedbackWidget } from "@/components/feedback-widget";
import { isLocale } from "@/lib/i18n";

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<unknown>;
};

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const resolved = (await params) as { locale?: string };
  const locale = resolved.locale;
  return (
    <>
      {children}
      {locale && isLocale(locale) && <FeedbackWidget locale={locale} />}
    </>
  );
}
