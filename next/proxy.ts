import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const LOCALE_CACHE_TTL_MS = 120_000;
const FALLBACK_DEFAULT_LOCALE = "en";

const BYPASS_PREFIXES = ["/api", "/_next", "/r/", "/uploads"] as const;

const BYPASS_EXACT = new Set(["/favicon.ico", "/robots.txt", "/sitemap.xml"]);

const STATIC_ASSET =
  /\.(?:ico|png|jpe?g|gif|webp|svg|css|js|mjs|json|woff2?|ttf|eot|map|txt|xml)$/i;

type RequestUrl = NextRequest["nextUrl"];

type LocaleApiItem = {
  code?: string | null;
  isDefault?: boolean | null;
};

type LocaleSettings = {
  locales: string[];
  defaultLocale: string;
};

let cachedLocaleSettings: LocaleSettings | null = null;
let cacheExpiresAt = 0;

function getStrapiBaseUrl(request: NextRequest): string {
  const configuredBaseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configuredBaseUrl) return configuredBaseUrl.replace(/\/$/, "");
  return new URL(request.url).origin;
}

function getLocalesEndpoint(request: NextRequest): string {
  return `${getStrapiBaseUrl(request)}/api/i18n/locales`;
}

function normalizeLocaleSettings(payload: unknown): LocaleSettings {
  if (!Array.isArray(payload)) {
    return {
      locales: [FALLBACK_DEFAULT_LOCALE],
      defaultLocale: FALLBACK_DEFAULT_LOCALE,
    };
  }

  const seen = new Set<string>();
  const locales: string[] = [];

  for (const item of payload as LocaleApiItem[]) {
    const code = typeof item?.code === "string" ? item.code.trim() : "";
    if (!code || seen.has(code)) continue;
    seen.add(code);
    locales.push(code);
  }

  const defaultItem = (payload as LocaleApiItem[]).find((item) => {
    const code = typeof item?.code === "string" ? item.code.trim() : "";
    return Boolean(code && item?.isDefault);
  });

  const defaultLocale =
    typeof defaultItem?.code === "string" && defaultItem.code.trim()
      ? defaultItem.code.trim()
      : (locales[0] ?? FALLBACK_DEFAULT_LOCALE);

  if (!locales.includes(defaultLocale)) locales.unshift(defaultLocale);

  return {
    locales: locales.length ? locales : [defaultLocale],
    defaultLocale,
  };
}

async function fetchLocaleSettings(
  request: NextRequest
): Promise<LocaleSettings> {
  const response = await fetch(getLocalesEndpoint(request), {
    headers: { Accept: "application/json" },
    next: { revalidate: 120 },
  });
  if (!response.ok)
    throw new Error(`Failed to load locales (${response.status})`);
  return normalizeLocaleSettings(await response.json());
}

async function getCachedLocaleSettings(
  request: NextRequest
): Promise<LocaleSettings> {
  const now = Date.now();
  if (cachedLocaleSettings && now < cacheExpiresAt) return cachedLocaleSettings;

  try {
    const settings = await fetchLocaleSettings(request);
    cachedLocaleSettings = settings;
    cacheExpiresAt = now + LOCALE_CACHE_TTL_MS;
    return settings;
  } catch {
    return (
      cachedLocaleSettings ?? {
        locales: [FALLBACK_DEFAULT_LOCALE],
        defaultLocale: FALLBACK_DEFAULT_LOCALE,
      }
    );
  }
}

function shouldBypassLocaleRouting(pathname: string): boolean {
  if (BYPASS_EXACT.has(pathname)) return true;
  if (BYPASS_PREFIXES.some((prefix) => pathname.startsWith(prefix)))
    return true;
  return STATIC_ASSET.test(pathname);
}

function withLocalePathname(url: RequestUrl, locale: string): RequestUrl {
  const localized = url.clone();
  localized.pathname =
    localized.pathname === "/"
      ? `/${locale}`
      : `/${locale}${localized.pathname}`;
  return localized;
}

function withoutDefaultLocalePrefix(
  url: RequestUrl,
  defaultLocale: string
): RequestUrl {
  const stripped = url.clone();
  const prefix = `/${defaultLocale}`;

  if (stripped.pathname === prefix || stripped.pathname === `${prefix}/`) {
    stripped.pathname = "/";
  } else if (stripped.pathname.startsWith(`${prefix}/`)) {
    stripped.pathname = stripped.pathname.slice(prefix.length) || "/";
  }

  return stripped;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Cheap early exit — no Strapi call needed
  if (shouldBypassLocaleRouting(pathname)) {
    return NextResponse.next();
  }

  // 2. Fetch locale settings from Strapi (cached for 120s)
  const { locales: availableLocales, defaultLocale } =
    await getCachedLocaleSettings(request);

  // 3. Root path — rewrite to default locale
  const firstSegment = pathname.split("/")[1] ?? "";
  if (!firstSegment) {
    return NextResponse.rewrite(
      withLocalePathname(request.nextUrl, defaultLocale)
    );
  }

  // 4. First segment is not a known locale — treat as a localeless page path
  //    and rewrite to default locale so [locale]/page.tsx gets a valid param
  if (!availableLocales.includes(firstSegment)) {
    return NextResponse.rewrite(
      withLocalePathname(request.nextUrl, defaultLocale)
    );
  }

  // 5. Strip redundant default locale prefix: /en/about → redirect to /about
  const hasDefaultLocalePrefix =
    pathname === `/${defaultLocale}` ||
    pathname.startsWith(`/${defaultLocale}/`);

  if (hasDefaultLocalePrefix) {
    return NextResponse.redirect(
      withoutDefaultLocalePrefix(request.nextUrl, defaultLocale)
    );
  }

  // 6. Non-default locale present and valid — pass through
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml).*)",
  ],
};

