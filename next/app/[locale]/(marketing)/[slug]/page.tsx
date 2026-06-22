import { Metadata } from "next";

import PageContent from "@/lib/shared/PageContent";
import fetchContentType from "@/lib/strapi/fetchContentType";
import {
  generateDefaultMetadata,
  generateMetadataObject,
} from "@/lib/shared/metadata";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const [pageData] = await Promise.all([
    fetchContentType(
      "pages",
      `filters[slug][$eq]=${slug}&filters[locale][$eq]=${locale}`,
      true
    ),
  ]);

  const seo = pageData?.seo ?? generateDefaultMetadata(pageData);
  const metadata = generateMetadataObject(seo);
  return metadata;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<any>;
}) {
  const { locale, slug } = await params;
  const searchParamsData = await searchParams;
  const pageData = await fetchContentType(
    "pages",
    `filters[slug][$eq]=${slug}&filters[locale][$eq]=${locale}`,
    true
  );

  if (!pageData) {
    return notFound();
  }

  return (
    <>
      {pageData?.seo?.structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(pageData.seo.structuredData).replace(
              /</g,
              "\\u003c"
            ),
          }}
        />
      )}
      <PageContent
        pageData={pageData}
        params={{ locale, slug }}
        searchParams={searchParamsData}
      />
    </>
  );
}

