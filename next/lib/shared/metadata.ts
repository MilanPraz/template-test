import { strapiImage } from "../strapi/strapiImage";

export function generateMetadataObject(seo: any) {
  const metaImage = seo?.metaImage;
  const imageUrl = metaImage?.formats?.large?.url
    ? strapiImage(metaImage.formats.large.url)
    : metaImage?.url
      ? strapiImage(metaImage.url)
      : undefined;

  const imageWidth = metaImage?.formats?.large?.width ?? metaImage?.width;
  const imageHeight = metaImage?.formats?.large?.height ?? metaImage?.height;
  const imageAlt = metaImage?.alternativeText || seo?.metaTitle;

  return {
    title: seo?.metaTitle || "Default Title",
    description: seo?.metaDescription || "Default Description",
    keywords: seo?.keywords,
    robots: seo?.metaRobots,
    alternates: {
      canonical: seo?.canonicalURL,
    },
    other: seo?.structuredData
      ? { "application/ld+json": JSON.stringify(seo.structuredData) }
      : undefined,
    openGraph: {
      title: seo?.ogTitle || seo?.metaTitle || "Default OG Title",
      description:
        seo?.ogDescription || seo?.metaDescription || "Default OG Description",
      url: seo?.canonicalURL,
      images: imageUrl
        ? [
            {
              url: imageUrl,
              width: imageWidth,
              height: imageHeight,
              alt: imageAlt,
            },
          ]
        : [],
    },
    twitter: {
      card: seo?.twitterCard || "summary_large_image",
      title: seo?.twitterTitle || seo?.metaTitle || "Default Twitter Title",
      description:
        seo?.twitterDescription ||
        seo?.metaDescription ||
        "Default Twitter Description",
      images: seo?.twitterImage
        ? [{ url: seo.twitterImage }]
        : imageUrl
          ? [{ url: imageUrl }]
          : [],
    },
  };
}

interface SeoExtracted {
  titles: string[];
  descriptions: string[];
  images: string[];
}

const TITLE_KEYS = new Set(["title", "heading", "name"]);
const DESCRIPTION_KEYS = new Set(["description", "summary", "content", "text"]);
const IMAGE_REGEX = /\.(jpg|jpeg|png|webp|avif)$/i;

const SKIP_KEYS = new Set(["related", "formats", "provider_metadata"]);

function extractSeoContent(
  data: unknown,
  result: SeoExtracted = { titles: [], descriptions: [], images: [] },
  depth = 0
): SeoExtracted {
  if (!data || depth > 8) return result;

  if (Array.isArray(data)) {
    for (const item of data) {
      extractSeoContent(item, result, depth + 1);
    }
    return result;
  }

  if (typeof data === "object" && data !== null) {
    const obj = data as Record<string, unknown>;

    for (const [key, value] of Object.entries(obj)) {
      if (SKIP_KEYS.has(key)) continue;

      const normalizedKey = key.toLowerCase();

      if (
        TITLE_KEYS.has(normalizedKey) &&
        typeof value === "string" &&
        value.trim()
      ) {
        result.titles.push(value.trim());
      } else if (
        DESCRIPTION_KEYS.has(normalizedKey) &&
        typeof value === "string" &&
        value.trim()
      ) {
        result.descriptions.push(value.trim());
      } else if (
        normalizedKey === "url" &&
        typeof value === "string" &&
        IMAGE_REGEX.test(value)
      ) {
        result.images.push(value);
      }

      if (value && typeof value === "object") {
        extractSeoContent(value, result, depth + 1);
      }
    }
  }

  return result;
}

function pickBestDescription(descriptions: string[]): string {
  if (!descriptions.length) return "";
  const fits = descriptions
    .filter((d) => d.length <= 160)
    .sort((a, b) => b.length - a.length);
  return fits[0] ?? descriptions[0].slice(0, 160).trimEnd();
}

export function generateDefaultMetadata(pageData: unknown) {
  const page = pageData as Record<string, unknown> | null;
  if (!page) {
    return buildMetadata("Default Title", "Default Description", null);
  }

  const dynamicZone = Array.isArray(page.dynamic_zone) ? page.dynamic_zone : [];
  const firstSection = dynamicZone[0] as Record<string, unknown> | undefined;

  const title =
    (typeof firstSection?.title === "string" && firstSection.title.trim()) ||
    extractSeoContent(pageData).titles[0] ||
    "Default Title";

  const description =
    (typeof firstSection?.description === "string" &&
      firstSection.description.trim()) ||
    pickBestDescription(extractSeoContent(pageData).descriptions) ||
    "Default Description";

  const extracted = extractSeoContent(pageData);
  const image =
    extracted.images.length > 0 ? { url: extracted.images[0] } : null;

  return buildMetadata(title, description.slice(0, 160), image);
}

function buildMetadata(
  title: string,
  description: string,
  image: { url: string } | null
) {
  return {
    metaTitle: title,
    metaDescription: description,
    ogTitle: title,
    ogDescription: description,
    twitterTitle: title,
    twitterDescription: description,
    twitterCard: "summary_large_image" as const,
    metaImage: image,
    twitterImage: image?.url ?? null,
  };
}

