import NextLink from "next/link";
import type { ComponentProps } from "react";

export type AppLinkProps = ComponentProps<typeof NextLink>;

/**
 * Wrapper around next/link with viewport prefetch disabled by default.
 * High-link-density pages (player profiles, relations, race results, hubs)
 * otherwise emit dozens of concurrent ?_rsc= requests on mount, inflating
 * origin load and triggering edge rate limits for normal browsers.
 */
export function AppLink({ prefetch = false, ...props }: AppLinkProps) {
  return <NextLink prefetch={prefetch} {...props} />;
}

export default AppLink;
