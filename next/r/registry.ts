export const componentRegistry: Record<string, () => Promise<any>> = {
  "blog:blog1-list": () => import("@xsite/ui-blog1/list"),
  "blog:blog1-detail": () => import("@xsite/ui-blog1/detail"),
  "hero:hero1": () => import("@xsite/ui-hero1"),
  "about:about1": () => import("@xsite/ui-about1"),
  "header:header1": () => import("@xsite/ui-header1"),
  "footer:footer1": () => import("@xsite/ui-footer1"),
  "grid:grid1": () => import("@xsite/ui-grid1"),
  "stat:stat2": () => import("@xsite/ui-stat2"),
  "story-block:story-block1": () => import("@xsite/ui-story-block1"),
  "story-block:story-block2": () => import("@xsite/ui-story-block2"),
  "story-block:story-block3": () => import("@xsite/ui-story-block3"),
};
