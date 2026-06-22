import type { MetadataRoute } from "next";

import fetchContentType from "@/lib/strapi/fetchContentType";

type StrapiCollectionItem = {
  id: number;
  slug?: string;
  updatedAt?: string;
  attributes?: Record<string, any>;
};

type StrapiCollectionResponse = {
  data?: StrapiCollectionItem[];
  meta?: {
    pagination?: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
};

type LocaleApiItem = {
  code?: string | null;
  isDefault?: boolean | null;
};

type LocaleSettings = {
  locales: string[];
  defaultLocale: string;
};

function getStrapiField<T>(
  item: StrapiCollectionItem,
  field: string
): T | undefined {
  return (item.attributes?.[field] ?? item[field as keyof typeof item]) as
    | T
    | undefined;
}

function getBaseUrl() {
  const raw =
    process.env.NEXT_PUBLIC_API_URL ||
    `http://localhost:${process.env.PORT || 3000}`;
  return raw.startsWith("http://") || raw.startsWith("https://")
    ? raw
    : `https://${raw}`;
}

function getLocalesEndpoint() {
  return `${process.env.NEXT_PUBLIC_API_URL?.replace(
    /\/$/,
    ""
  )}/api/i18n/locales`;
}

function normalizeLocaleSettings(payload: unknown): LocaleSettings {
  if (!Array.isArray(payload)) {
    return { locales: ["en"], defaultLocale: "en" };
  }

  const seen = new Set<string>();
  const locales: string[] = [];

  for (const item of payload as LocaleApiItem[]) {
    const code = typeof item?.code === "string" ? item.code.trim() : "";
    if (!code || seen.has(code)) continue;

    seen.add(code);
    locales.push(code);
  }

  const defaultLocaleItem = (payload as LocaleApiItem[]).find((item) => {
    const code = typeof item?.code === "string" ? item.code.trim() : "";
    return Boolean(code && item?.isDefault);
  });

  const defaultLocale =
    typeof defaultLocaleItem?.code === "string" && defaultLocaleItem.code.trim()
      ? defaultLocaleItem.code.trim()
      : (locales[0] ?? "en");

  return {
    locales: locales.length ? locales : [defaultLocale],
    defaultLocale,
  };
}

async function fetchLocaleSettings(): Promise<LocaleSettings> {
  try {
    const response = await fetch(getLocalesEndpoint(), {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Failed to load locales (${response.status})`);
    }

    return normalizeLocaleSettings(await response.json());
  } catch {
    return { locales: ["en"], defaultLocale: "en" };
  }
}

function withLocale(locale: string, defaultLocale: string, path: string) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const route = normalized === "/homepage" ? "" : normalized;

  if (locale === defaultLocale) {
    return route.replace(/\/+$/, "") || "/";
  }

  return `/${locale}${route}`.replace(/\/+$/, "") || `/${locale}`;
}

async function fetchAllSlugsForType(contentType: string, locale: string) {
  const slugs: Array<{ slug: string; updatedAt?: string }> = [];

  let page = 1;
  while (true) {
    const res = (await fetchContentType(
      contentType,
      [
        "fields[0]=slug",
        "fields[1]=updatedAt",
        `filters[locale][$eq]=${encodeURIComponent(locale)}`,
        `pagination[page]=${page}`,
        "pagination[pageSize]=100",
      ].join("&"),
      false
    )) as StrapiCollectionResponse | undefined;

    const items = Array.isArray(res?.data) ? res!.data : [];
    for (const item of items) {
      const slug = getStrapiField<string>(item, "slug");
      if (typeof slug === "string" && slug.trim()) {
        slugs.push({
          slug,
          updatedAt: getStrapiField<string>(item, "updatedAt"),
        });
      }
    }

    const pageCount = res?.meta?.pagination?.pageCount;
    if (!pageCount || page >= pageCount) break;
    page += 1;
  }

  return slugs;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();
  const { locales, defaultLocale } = await fetchLocaleSettings();

  // 1) Static pages (from Strapi `pages`)
  const pageEntriesByLocale = await Promise.all(
    locales.map(async (locale) => {
      const pages = await fetchAllSlugsForType("pages", locale);
      return { locale, pages };
    })
  );

  // Split out detail templates like `<collection>-detail` from actual sitemap URLs.
  const detailTemplatesByLocale = new Map<string, string[]>();
  const staticPageUrls: MetadataRoute.Sitemap = [];

  for (const { locale, pages } of pageEntriesByLocale) {
    const detailTemplates: string[] = [];

    for (const p of pages) {
      if (p.slug === "homepage") {
        staticPageUrls.push({
          url: new URL(
            withLocale(locale, defaultLocale, "/"),
            baseUrl
          ).toString(),
          lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        });
        continue;
      }

      if (p.slug.endsWith("-detail")) {
        detailTemplates.push(p.slug);
        continue;
      }

      staticPageUrls.push({
        url: new URL(
          withLocale(locale, defaultLocale, `/${p.slug}`),
          baseUrl
        ).toString(),
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
      });
    }

    detailTemplatesByLocale.set(locale, detailTemplates);
  }

  // 2) Dynamic collection item pages (for each `<collection>-detail` template)
  // Route shape is `/${locale}/${collection}/${pid}` where pid is the item's slug.
  const dynamicUrls: MetadataRoute.Sitemap = [];

  await Promise.all(
    locales.map(async (locale) => {
      const templates = detailTemplatesByLocale.get(locale) ?? [];
      const collections = templates
        .map((t) => t.replace(/-detail$/, ""))
        .filter(Boolean);

      await Promise.all(
        collections.map(async (collection) => {
          const items = await fetchAllSlugsForType(collection, locale);
          for (const item of items) {
            dynamicUrls.push({
              url: new URL(
                withLocale(
                  locale,
                  defaultLocale,
                  `/${collection}/${item.slug}`
                ),
                baseUrl
              ).toString(),
              lastModified: item.updatedAt
                ? new Date(item.updatedAt)
                : new Date(),
            });
          }
        })
      );
    })
  );

  return [...staticPageUrls, ...dynamicUrls];
}

