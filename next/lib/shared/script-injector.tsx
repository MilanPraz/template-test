"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

type SiteScriptCategory = "analytics" | "chat" | "marketing" | "other";

export type SiteScript = {
  id: string;
  src?: string;
  category?: SiteScriptCategory;
  strategy: "beforeInteractive" | "afterInteractive" | "lazyOnload";
  attributes?: Record<string, string | boolean>;
  inlineScript?: string;
  componentHtml?: string;
  enabled: boolean;
  includeRoutes?: string[];
  excludeRoutes?: string[];
};

type Props = {
  scripts: SiteScript[];
};

function isRouteMatch(pathname: string, route: string) {
  if (route === pathname) return true;

  if (route.endsWith("*")) {
    return pathname.startsWith(route.slice(0, -1));
  }

  return false;
}

function shouldLoadScript(script: SiteScript, pathname: string) {
  if (!script.enabled) return false;

  if (
    script.includeRoutes?.length &&
    !script.includeRoutes.some((route) => isRouteMatch(pathname, route))
  ) {
    return false;
  }

  if (
    script.excludeRoutes?.length &&
    script.excludeRoutes.some((route) => isRouteMatch(pathname, route))
  ) {
    return false;
  }

  return true;
}

export function SiteScriptInjector({ scripts }: Props) {
  const pathname = usePathname();

  const allowedScripts = scripts.filter((script) =>
    shouldLoadScript(script, pathname)
  );

  return (
    <>
      {allowedScripts.map((script) => (
        <div key={script.id}>
          {script.componentHtml && (
            <div
              dangerouslySetInnerHTML={{
                __html: script.componentHtml,
              }}
            />
          )}

          {script.src ? (
            <Script
              id={script.id}
              src={script.src}
              strategy={script.strategy}
              {...script.attributes}
            />
          ) : (
            <Script
              id={script.id}
              strategy={script.strategy}
              dangerouslySetInnerHTML={{
                __html: script.inlineScript ?? "",
              }}
              {...script.attributes}
            />
          )}
        </div>
      ))}
    </>
  );
}
