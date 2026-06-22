"use strict";

async function handleNavigationEntry(app, entries) {
  if (!Array.isArray(entries) || !entries.length) return;

  const NAV_UID = "plugin::navigation.navigation";
  const ITEM_UID = "plugin::navigation.navigation-item";
  const AUD_UID = "plugin::navigation.audience";

  const now = () => new Date();

  const normalizeItem = (raw) => ({
    title: raw.title,
    type: raw.type,
    path: raw.type === "EXTERNAL" ? null : raw.path ?? raw.internalPath ?? null,
    externalPath: raw.type === "EXTERNAL" ? raw.path ?? null : null,
    uiRouterKey: raw.uiRouterKey ?? raw.path ?? raw.internalPath ?? null,
    order: Number.isInteger(raw.order) ? raw.order : 0,
    menuAttached:
      typeof raw.menuAttached === "boolean" ? raw.menuAttached : true,
    publishedAt: now(),
  });

  const audienceCache = { byKey: new Map(), byName: new Map() };

  const getAudienceDocIds = async (rawItem) => {
    if (Array.isArray(rawItem?.audienceDocIds) && rawItem.audienceDocIds.length)
      return rawItem.audienceDocIds.filter(Boolean);

    const fromDocs = (rawItem?.audiences || [])
      .map((a) => a?.documentId)
      .filter(Boolean);
    if (fromDocs.length) return fromDocs;

    const wanted = (rawItem?.audiences || [])
      .map((a) => ({ key: a?.key, name: a?.name }))
      .filter((a) => a.key || a.name);

    const docIds = [];
    for (const a of wanted) {
      if (a.key) {
        if (!audienceCache.byKey.has(a.key)) {
          const [hit] = await app
            .documents(AUD_UID)
            .findMany({ where: { key: a.key }, limit: 1 });
          audienceCache.byKey.set(a.key, hit?.documentId || null);
        }
        const id = audienceCache.byKey.get(a.key);
        if (id) docIds.push(id);
      } else if (a.name) {
        if (!audienceCache.byName.has(a.name)) {
          const [hit] = await app
            .documents(AUD_UID)
            .findMany({ where: { name: a.name }, limit: 1 });
          audienceCache.byName.set(a.name, hit?.documentId || null);
        }
        const id = audienceCache.byName.get(a.name);
        if (id) docIds.push(id);
      }
    }
    return docIds;
  };

  const pruneRemovedNavigations = async () => {
    const jsonSlugs = new Set(entries.map((n) => n.slug).filter(Boolean));
    const allNavs = await app
      .documents(NAV_UID)
      .findMany()
      .catch(() => []);
    for (const nav of allNavs) {
      if (!jsonSlugs.has(nav.slug) || nav.slug === "navigation") {
        await app
          .documents(NAV_UID)
          .delete({ documentId: nav.documentId })
          .catch(() => null);
      }
    }
  };

  await pruneRemovedNavigations();

  const createNavigation = async (entry) => {
    const created = await app.documents(NAV_UID).create({
      data: {
        name: entry.name,
        slug: entry.slug,
        visible: !!entry.visible,
        publishedAt: now(),
      },
    });
    return created.documentId;
  };

  const createItemRecursive = async (
    navigationDocId,
    rawItem,
    parentDocId,
    childrenByParentId
  ) => {
    const base = normalizeItem(rawItem);
    const audienceDocIds = await getAudienceDocIds(rawItem);

    const data = {
      ...base,
      master: { set: [{ documentId: navigationDocId }] },
    };

    if (parentDocId) {
      data.parent = { set: [{ documentId: parentDocId }] };
    }

    if (audienceDocIds.length) {
      data.audience = {
        set: audienceDocIds.map((d) => ({ documentId: d })),
      };
    }

    const created = await app.documents(ITEM_UID).create({ data });
    const thisDocId = created.documentId;

    const children = childrenByParentId.get(rawItem.id) || [];
    for (const child of children) {
      await createItemRecursive(
        navigationDocId,
        child,
        thisDocId,
        childrenByParentId
      );
    }
  };

  for (const entry of entries) {
    if (!entry?.name || !entry?.slug) continue;

    const existing = await app.documents(NAV_UID).findMany({
      where: { slug: entry.slug },
      limit: 1,
    });

    if (existing?.[0]) {
      await app
        .documents(NAV_UID)
        .delete({ documentId: existing[0].documentId })
        .catch(() => null);
    }

    const navigationDocId = await createNavigation(entry);

    const rawItems = Array.isArray(entry.items) ? entry.items : [];

    const childrenByParentId = new Map();
    for (const item of rawItems) {
      const pid = item.parentId || null;
      if (!childrenByParentId.has(pid)) childrenByParentId.set(pid, []);
      childrenByParentId.get(pid).push(item);
    }

    const roots = childrenByParentId.get(null) || [];

    for (const root of roots) {
      await createItemRecursive(
        navigationDocId,
        root,
        null,
        childrenByParentId
      );
    }
  }
}

module.exports = { handleNavigationEntry };
