import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

const COMMON_DISALLOW = [
  "/api/",
  "/login",
  "/*/login",
  "/observability",
  "/*/observability",
  "/*?*q=",
  "/*?*organizationType=",
  "/*?*organization=",
  "/*?*hometown=",
  "/*?*status=",
  "/*?*tab=",
  "/*?*raceUnit=",
  "/*/players/*/head-to-head/",
  "/*/players/*/relations",
];

const AI_SEARCH_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
  "Applebot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: COMMON_DISALLOW,
      },
      {
        userAgent: AI_SEARCH_BOTS,
        allow: "/",
        disallow: COMMON_DISALLOW,
      },
    ],
    sitemap: `${siteConfig.siteUrl}/sitemap-index.xml`,
    host: siteConfig.siteUrl,
  };
}
