import { componentRegistry } from "@/r/registry";
import { componentGrouping } from "@/utils/componentsGrouping";
import DynamicZoneManager from "@xsite/core/dynamicZoneManager";

export default function PageContent({
  pageData,
  params,
  searchParams,
}: {
  pageData: any;
  params: { locale: string; slug: string; pid?: string };
  searchParams: { page?: string };
}) {
  const dynamicZone = componentGrouping(pageData?.dynamic_zone);

  return (
    <div className="relative overflow-hidden w-full">
      {dynamicZone && (
        <DynamicZoneManager
          dynamicZone={dynamicZone}
          locale={pageData.locale}
          params={params}
          searchParams={searchParams}
          componentRegistry={componentRegistry}
        />
      )}
    </div>
  );
}
