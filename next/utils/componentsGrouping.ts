const groupingComponentCategories = ["dynamic-zone.group-tab"];

export const componentGrouping = (dynamicZone: any) => {
  if (!Array.isArray(dynamicZone)) return [];

  const bySectionId = new Map<string, any>();
  for (const component of dynamicZone) {
    if (
      component &&
      typeof component.sectionId === "string" &&
      component.sectionId.length > 0
    ) {
      bySectionId.set(component.sectionId, component);
    }
  }

  const consumedSectionIds = new Set<string>();
  const groupTabGroupedZone = new Map<number, any[]>();

  // Pass 1: resolve all group-tab references (in group-tab order)
  for (let i = 0; i < dynamicZone.length; i++) {
    const component = dynamicZone[i];
    if (!component) continue;
    if (!groupingComponentCategories.includes(component.__component)) continue;

    const tabValues: string[] = Array.isArray(component.tabs)
      ? component.tabs
          .map((t: any) => (t && typeof t === "object" ? t.value : undefined))
          .filter(
            (v: any): v is string => typeof v === "string" && v.length > 0
          )
      : [];

    const groupedDynamicZone = tabValues
      .map((sectionId) => {
        const matched = bySectionId.get(sectionId);
        if (!matched) return null;
        if (consumedSectionIds.has(sectionId)) return null;
        consumedSectionIds.add(sectionId);
        return matched;
      })
      .filter(Boolean);

    groupTabGroupedZone.set(i, groupedDynamicZone);
  }

  // Pass 2: build final list, removing consumed components from main hierarchy
  const finalComponentList: any[] = [];
  for (let i = 0; i < dynamicZone.length; i++) {
    const component = dynamicZone[i];
    if (!component) continue;

    if (groupingComponentCategories.includes(component.__component)) {
      finalComponentList.push({
        ...component,
        dynamicZone: groupTabGroupedZone.get(i) ?? [],
      });

      continue;
    }

    if (
      typeof component.sectionId === "string" &&
      consumedSectionIds.has(component.sectionId)
    ) {
      continue;
    }

    finalComponentList.push(component);
  }

  return finalComponentList;
};
