import { componentCategoryMapper } from "@/r/componentMapper";
import { componentRegistry } from "@/r/registry";

export type ImportType = "static" | "list" | "detail";

export async function safeImport(
  path: string,
  type?: ImportType
): Promise<any> {
  "use server";
  try {
    const registryKey = componentCategoryMapper[path.toLowerCase()];
    if (!registryKey) return null;

    const mod = await componentRegistry[registryKey]();
    if (!mod) return null;

    let suffix = "";
    switch (type) {
      case "list":
        suffix = "List";
        break;
      case "detail":
        suffix = "Detail";
        break;
      case "static":
      default:
        return Object.values(mod)[0] || null;
    }

    const matchedKey = Object.keys(mod).find((key) =>
      key.toLowerCase().endsWith(suffix.toLowerCase())
    );
    if (matchedKey) return mod[matchedKey];

    return Object.values(mod)[0] || null;
  } catch (err) {
    console.warn(`[LocaleLayout] Component not found: ${path}`, err);
    return null;
  }
}

