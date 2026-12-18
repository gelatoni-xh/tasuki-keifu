import { NextRequest, NextResponse } from "next/server";

import { isLocale } from "@/lib/i18n";

export function observabilityLocale(value: string) {
  const lower = value.toLowerCase();
  const locale = lower === "zh-hant" ? "zh-Hant" : lower;
  return isLocale(locale) ? locale : "en";
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/")) return NextResponse.next();
  const localizedLogin = path.match(/^\/([a-z-]+)\/login$/i);
  if (localizedLogin) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `/${observabilityLocale(localizedLogin[1])}/observability`);
    return NextResponse.redirect(login);
  }
  const localizedObservability = path.match(/^\/([a-z-]+)\/observability(?:\/|$)/i);
  if (localizedObservability && !isLocale(localizedObservability[1])) {
    const fallback = new URL(`/${observabilityLocale(localizedObservability[1])}/observability`, request.url);
    fallback.search = request.nextUrl.search;
    return NextResponse.redirect(fallback);
  }
  const requestHeaders = new Headers(request.headers);
  const firstSegment = path.split("/")[1];
  if (firstSegment && isLocale(firstSegment)) {
    requestHeaders.set("x-tasuki-locale", firstSegment);
  }
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = { matcher: ["/((?!_next/|favicon.ico).*)"] };
