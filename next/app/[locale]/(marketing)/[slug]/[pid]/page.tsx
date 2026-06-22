import {
  generateDefaultMetadata,
  generateMetadataObject,
} from "@/lib/shared/metadata";
import PageContent from "@/lib/shared/PageContent";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { Metadata } from "next";

type MetadataType = {
  locale: string;
  slug: string;
  pid: string;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<MetadataType>;
}): Promise<Metadata> {
  const { locale, slug, pid } = await params;
  const pageData = await fetchContentType(
    slug,
    `filters[slug][$eq]=${pid}&filters[locale][$eq]=${locale}&populate=seo.metaImage`,
    true
  );

  const seo = pageData?.seo ?? generateDefaultMetadata(pageData);
  const metadata = generateMetadataObject(seo);
  return metadata;
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string; pid: string }>;
}) {
  const { locale, slug, pid } = await params;
  const pageData = await fetchContentType(
    "pages",
    `filters[slug][$eq]=${slug}-detail&filters[locale][$eq]=${locale}`,
    true
  );

  return (
    <div>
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
        params={{ locale, slug, pid }}
        searchParams={{}}
      />
    </div>
  );
}

