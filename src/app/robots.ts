import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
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
        ],
      },
    ],
    sitemap: `${siteConfig.siteUrl}/sitemap-index.xml`,
    host: siteConfig.siteUrl,
  };
}
