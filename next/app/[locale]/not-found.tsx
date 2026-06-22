export const dynamic = "force-dynamic";

import NotFoundFallback from "@/components/fallbackComponent";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { safeImport } from "@/utils/safeImport";
import { toKebabCase } from "@/utils/toKebabCase";

export default async function NotFound() {
  const pageData = await fetchContentType("global", "", true);
  const notFoundData = pageData?.["not-found"];

  if (!notFoundData) {
    return <NotFoundFallback />;
  }

  const variant = notFoundData?.cmp_variant;
  if (!variant) {
    return <NotFoundFallback />;
  }

  const Component =
    (await safeImport(toKebabCase(variant))) || NotFoundFallback;

  return (
    <div className="flex flex-col items-center justify-center h-screen w-full">
      <Component {...notFoundData} />
    </div>
  );
}
