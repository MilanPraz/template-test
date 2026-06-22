"use strict";

async function handleAudienceEntry(app, entries) {
  const UID = "plugin::navigation.audience";
  if (!Array.isArray(entries)) return;

  const now = () => new Date();

  const pruneRemovedAudiences = async () => {
    const jsonKeys = new Set(entries.map((a) => a.key).filter(Boolean));
    const all = await app
      .documents(UID)
      .findMany()
      .catch(() => []);
    for (const aud of all) {
      if (!jsonKeys.has(aud.key)) {
        await app
          .documents(UID)
          .delete({ documentId: aud.documentId })
          .catch(() => null);
      }
    }
  };

  await pruneRemovedAudiences();

  for (const entry of entries) {
    if (!entry?.name || !entry?.key) continue;

    const [existing] = await app
      .documents(UID)
      .findMany({ where: { key: entry.key }, limit: 1 });

    const data = {
      name: entry.name,
      key: entry.key,
      publishedAt: now(),
    };

    if (existing) {
      await app
        .documents(UID)
        .update({ documentId: existing.documentId, data })
        .catch(() => null);
    } else {
      await app
        .documents(UID)
        .create({ data })
        .catch(() => null);
    }
  }
}

module.exports = { handleAudienceEntry };
