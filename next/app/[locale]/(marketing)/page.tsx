import { Metadata } from "next";

import {
  generateDefaultMetadata,
  generateMetadataObject,
} from "@/lib/shared/metadata";
import PageContent from "@/lib/shared/PageContent";
import fetchContentType from "@/lib/strapi/fetchContentType";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const pageData = await fetchContentType(
    "pages",
    `filters[slug][$eq]=homepage&filters[locale][$eq]=${locale}`,
    true
  );

  const seo = pageData?.seo ?? generateDefaultMetadata(pageData);
  const metadata = generateMetadataObject(seo);
  return metadata;
}

export default async function HomePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<any>;
}) {
  const { locale } = await params;
  const searchParamsData = await searchParams;
  const pageData = await fetchContentType(
    "pages",
    `filters[slug][$eq]=homepage&filters[locale][$eq]=${locale}`,
    true
  );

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
        params={{ locale, slug: "homepage" }}
        searchParams={searchParamsData}
      />
    </>
  );
}

