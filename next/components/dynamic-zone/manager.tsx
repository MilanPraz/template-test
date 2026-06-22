// import fetchContentType from "@/lib/strapi/fetchContentType";
// import { safeImport } from "@/utils/safeImport";
// import { toKebabCase } from "@/utils/toKebabCase";
// import React from "react";

// interface DynamicZoneComponent {
//   __component: string;
//   id: number;
//   [key: string]: any;
// }

// interface Props {
//   dynamicZone: DynamicZoneComponent[];
//   locale: string;
//   params: { locale: string; slug: string; pid?: string };
//   searchParams: { page?: string };
// }

// const DynamicZoneManager: React.FC<Props> = async ({
//   dynamicZone,
//   locale,
//   params,
//   searchParams,
// }) => {
//   const components = await Promise.all(
//     dynamicZone.map(async (componentData) => {
//       const Component = await safeImport(
//         toKebabCase(componentData.cmp_variant)
//       );

//       if (!Component) {
//         console.warn(
//           `No component found for: ${toKebabCase(componentData.cmp_variant)}`
//         );
//         return null;
//       }

//       return {
//         Component,
//         componentData,
//       };
//     })
//   );

//   const validComponents = components.filter(
//     (
//       item
//     ): item is {
//       Component: React.ComponentType<any>;
//       componentData: DynamicZoneComponent;
//     } => item !== null
//   );

//   return (
//     <div>
//       {validComponents.map(({ Component, componentData }) => (
//         <Component
//           key={componentData.id}
//           {...componentData}
//           locale={locale}
//           params={params}
//           searchParams={searchParams}
//           fetchContentType={fetchContentType}
//           safeImport={safeImport}
//         />
//       ))}
//     </div>
//   );
// };

// export default DynamicZoneManager;

import fetchContentType from "@/lib/strapi/fetchContentType";
import { safeImport } from "@/utils/safeImport";
import { toKebabCase } from "@/utils/toKebabCase";
import React from "react";

interface DynamicZoneComponent {
  __component: string;
  id: number;
  cmp_variant: string;
  [key: string]: any;
}

interface Props {
  dynamicZone: DynamicZoneComponent[];
  locale: string;
  params: { locale: string; slug: string; pid?: string };
  searchParams: { page?: string };
  componentRegistry?: any;
}

function isClientComponent(Component: any) {
  return (
    typeof Component === "object" &&
    Component?.$$typeof?.toString() === "Symbol(react.client.reference)"
  );
}

const DynamicZoneManager = async ({
  dynamicZone,
  locale,
  params,
  searchParams,
  componentRegistry,
}: Props) => {
  const components = await Promise.all(
    dynamicZone.map(async (componentData) => {
      const Component = await safeImport(
        toKebabCase(componentData.cmp_variant)
      );

      if (!Component) {
        console.warn(
          `No component found for: ${toKebabCase(componentData.cmp_variant)}`
        );
        return null;
      }

      const isClient = isClientComponent(Component);

      return {
        Component,
        componentData,
        isClient,
      };
    })
  );

  return (
    <div>
      {components.map(
        (item) =>
          item && (
            <item.Component
              key={item.componentData.id}
              {...item.componentData}
              locale={locale}
              params={params}
              searchParams={searchParams}
              {...(!item.isClient && {
                fetchContentType,
                safeImport,
              })}
            />
          )
      )}
    </div>
  );
};

export default DynamicZoneManager;
