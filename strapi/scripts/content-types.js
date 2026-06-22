"use strict";

const fs = require("fs-extra");
const { checkFileExistsBeforeUpload } = require("./upload-file");
const { downloadFile } = require("./download");
const { autoGenerateSlug } = require("./utils");
const { handleNavigationEntry } = require("./navigation");
const { handleAudienceEntry } = require("./audience");

function safeIsObject(val) {
  return val && typeof val === "object" && !Array.isArray(val);
}

function sanitizeEmptyValues(data) {
  if (Array.isArray(data)) {
    return data.map(sanitizeEmptyValues);
  }

  if (data && typeof data === "object") {
    const cleaned = {};

    for (const key in data) {
      const value = data[key];

      if (value === "") {
        cleaned[key] = null;
      } else {
        cleaned[key] = sanitizeEmptyValues(value);
      }
    }

    return cleaned;
  }

  return data;
}

function formatSeedingError(err) {
  if (!err) return String(err);
  const list = err?.details?.errors ?? err?.errors;
  if (Array.isArray(list) && list.length > 0) {
    const lines = list.map((e, i) => {
      const path =
        e?.path != null
          ? Array.isArray(e.path)
            ? e.path.join(".")
            : String(e.path)
          : (e?.name ?? "?");
      const msg =
        e?.message ?? e?.msg ?? (typeof e === "string" ? e : JSON.stringify(e));
      return `  ${i + 1}. ${path}: ${msg}`;
    });
    const heading = err?.message ? `${err.message}\n` : "";
    return heading + lines.join("\n");
  }
  return err?.message ?? String(err);
}

function sanitizeDynamicZoneBlock(block) {
  const forbidden = [
    "id",
    "documentId",
    "createdAt",
    "updatedAt",
    "publishedAt",
    "__v",
    "provider",
    "formats",
    "hash",
    "ext",
    "mime",
    "size",
    "caption",
    "path",
    "previewUrl",
  ];
  const cleaned = {};
  for (const key in block)
    if (!forbidden.includes(key)) cleaned[key] = block[key];
  return cleaned;
}

async function uploadDataFilesWithinDataObject(data) {
  try {
    if (!data || typeof data !== "object") return data;
    if (data?.url && typeof data.url === "string" && data.url.startsWith("/")) {
      try {
        return await checkFileExistsBeforeUpload(
          [data.url],
          data?.alternativeText || "alt"
        );
      } catch {
        return null;
      }
    }

    const match = ["http:", "https:", "www"];
    if (
      data?.url &&
      typeof data.url === "string" &&
      data.url.split("/")?.some((x) => match.includes(x))
    ) {
      try {
        return await downloadFile(data);
      } catch {
        return null;
      }
    }
    if ((data?.id || data?.documentId) && !data?.url) {
      return data;
    }

    if (Array.isArray(data))
      return await Promise.all(
        data.map((item) => uploadDataFilesWithinDataObject(item ?? {}))
      );

    const processed = {};
    for (const key in data)
      processed[key] = await uploadDataFilesWithinDataObject(data[key]);

    return processed;
  } catch {
    return data;
  }
}

async function createRelatedEntries(app, uid, data) {
  try {
    if (!safeIsObject(data)) return data;

    const schema = app.contentTypes?.[uid] || app.components?.[uid];
    if (!schema) return data;

    const processed = {};

    for (const key in data) {
      const value = data[key];
      const field = schema.attributes?.[key];

      if (!field || value == null) {
        processed[key] = value;
        continue;
      }

      if (field.type === "relation") {
        const targetUid = field.target;

        if (Array.isArray(value)) {
          const arr = [];
          for (const item of value) {
            if (!safeIsObject(item)) continue;
            const targetSchema = app.contentTypes?.[targetUid];
            if (targetSchema) autoGenerateSlug(item, targetSchema);
            const clean = await createRelatedEntries(app, targetUid, item);
            const created = await app
              .documents(targetUid)
              .create({ data: clean })
              .catch(() => null);
            if (created?.documentId) {
              await app
                .documents(targetUid)
                .publish({ documentId: created.documentId })
                .catch(() => null);
              arr.push(created);
            }
          }
          processed[key] = arr;
        } else {
          if (!safeIsObject(value)) {
            processed[key] = value;
            continue;
          }
          const targetSchema = app.contentTypes?.[targetUid];
          if (targetSchema) autoGenerateSlug(value, targetSchema);
          const clean = await createRelatedEntries(app, targetUid, value);
          const created = await app
            .documents(targetUid)
            .create({ data: clean })
            .catch(() => null);
          if (created?.documentId)
            await app
              .documents(targetUid)
              .publish({ documentId: created.documentId })
              .catch(() => null);
          processed[key] = created;
        }
      } else if (field.type === "component") {
        const compUid = field.component;
        if (field.repeatable) {
          const arr = Array.isArray(value) ? value : [];
          processed[key] = await Promise.all(
            arr.map((item) => createRelatedEntries(app, compUid, item ?? {}))
          );
        } else {
          processed[key] = value
            ? await createRelatedEntries(app, compUid, value)
            : value;
        }
      } else if (field.type === "dynamiczone") {
        const arr = Array.isArray(value) ? value : [];
        processed[key] = await Promise.all(
          arr.map(async (block) => {
            if (!block?.__component) return block;
            const { __component, ...rest } = block;
            const resolved = await createRelatedEntries(app, __component, rest);
            return sanitizeDynamicZoneBlock({ __component, ...resolved });
          })
        );
      } else if (field.type === "media") {
        processed[key] = await uploadDataFilesWithinDataObject(value);
      } else processed[key] = value;
    }

    return processed;
  } catch {
    return data;
  }
}

async function resolveRelationsForConnection(app, uid, data) {
  try {
    if (!safeIsObject(data)) return data;

    const schema = app.contentTypes?.[uid] || app.components?.[uid];
    if (!schema) return data;

    const resolved = {};

    for (const key in data) {
      const value = data[key];
      const field = schema.attributes?.[key];

      if (!field || value == null) {
        resolved[key] = value;
        continue;
      }

      if (field.type === "relation") {
        if (Array.isArray(value)) {
          resolved[key] = value
            .map((e) => e?.id || e?.documentId)
            .filter(Boolean);
        } else resolved[key] = value?.id || value?.documentId || value;
      } else if (field.type === "component") {
        const compUid = field.component;
        if (field.repeatable) {
          const arr = Array.isArray(value) ? value : [];
          resolved[key] = await Promise.all(
            arr.map((item) =>
              resolveRelationsForConnection(app, compUid, item ?? {})
            )
          );
        } else {
          resolved[key] = await resolveRelationsForConnection(
            app,
            compUid,
            value ?? {}
          );
        }
      } else if (field.type === "dynamiczone") {
        const arr = Array.isArray(value) ? value : [];
        resolved[key] = await Promise.all(
          arr.map(async (block) => {
            if (!block?.__component) return block;
            const { __component, ...rest } = block;
            const response = await resolveRelationsForConnection(
              app,
              __component,
              rest
            );
            return sanitizeDynamicZoneBlock({ __component, ...response });
          })
        );
      } else if (field.type === "media") {
        if (Array.isArray(value)) {
          resolved[key] = value
            .map((e) => e?.id || e?.documentId)
            .filter(Boolean);
        } else if (value && typeof value === "object") {
          resolved[key] = value?.id || value?.documentId || value;
        } else {
          resolved[key] = value;
        }
      } else resolved[key] = value;
    }

    return resolved;
  } catch {
    return data;
  }
}

async function overwriteSingleType(app, uid, data) {
  const existing = await app
    .documents(uid)
    .findMany()
    .catch(() => []);
  for (const e of existing)
    await app
      .documents(uid)
      .delete({ documentId: e.documentId })
      .catch(() => null);

  const created = await app.documents(uid).create({ data });
  if (!created?.documentId) {
    throw new Error("Create returned no document");
  }
  await app.documents(uid).publish({ documentId: created.documentId });
}

async function createEntry({ app, model, entry }) {
  const uid = `api::${model}.${model}`;
  const schema = app.contentTypes?.[uid];

  if (schema) autoGenerateSlug(entry, schema);

  const sanitizedEntry = sanitizeEmptyValues(entry);
  const createdRelations = await createRelatedEntries(app, uid, sanitizedEntry);

  const resolvedData = await resolveRelationsForConnection(
    app,
    uid,
    createdRelations
  );

  if (schema.kind === "singleType") {
    await overwriteSingleType(app, uid, resolvedData);
    return;
  }

  if (entry?.slug) {
    const existing = await app.query(uid).findMany({
      filters: { slug: entry.slug },
    });

    if (existing?.length) {
      await app.documents(uid).update({
        documentId: existing[0].documentId,
        data: resolvedData,
      });
      await app.documents(uid).publish({
        documentId: existing[0].documentId,
      });
      return;
    }
  }

  const created = await app
    .documents(uid)
    .create({ data: { ...resolvedData, publishedAt: new Date() } });

  if (!created?.documentId) {
    throw new Error("Create returned no document");
  }
  await app.documents(uid).publish({ documentId: created.documentId });
}

async function pruneRemovedEntries(app, model, jsonEntries) {
  const uid = `api::${model}.${model}`;
  const schema = app.contentTypes?.[uid];
  if (!schema) return;

  if (schema.kind === "singleType") return;

  const jsonSlugs = new Set(jsonEntries.map((e) => e?.slug).filter(Boolean));
  const existing = await app.query(uid).findMany();

  for (const entry of existing) {
    if (!jsonSlugs.has(entry.slug)) {
      await app
        .documents(uid)
        .delete({ documentId: entry.documentId })
        .catch(() => null);
    }
  }
}

async function pruneMissingSingleTypes(app, seededModels) {
  const seeded = new Set(seededModels);
  const allUids = Object.keys(app.contentTypes || {}).filter((uid) =>
    uid.startsWith("api::")
  );

  for (const uid of allUids) {
    const schema = app.contentTypes[uid];
    if (schema.kind !== "singleType") continue;

    const [, modelName] = uid.split(".");
    if (!seeded.has(modelName)) {
      const existing = await app
        .documents(uid)
        .findMany()
        .catch(() => []);
      for (const doc of existing) {
        await app
          .documents(uid)
          .delete({ documentId: doc.documentId })
          .catch(() => null);
      }
    }
  }
}

async function seedContentTypes(app) {
  try {
    const data = await fs.readJson("./data/data.json");

    const { navigation, audience, ...otherContentTypes } = data ?? {};

    await handleAudienceEntry(app, audience);
    await handleNavigationEntry(app, navigation);

    const contentTypes = Object.keys(otherContentTypes);
    let seededCount = 0;
    let failedCount = 0;

    for (const ct of contentTypes) {
      const entries = otherContentTypes[ct];
      const list = Array.isArray(entries) ? entries : [entries];

      for (const entry of list) {
        const identifier =
          entry?.slug ?? entry?.title ?? entry?.name ?? "(single type)";
        try {
          await createEntry({ app, model: ct, entry });
          app.log.info(`Seeded ${ct} (${identifier})`);
          seededCount++;
        } catch (err) {
          const errDetail = formatSeedingError(err);
          app.log.error(
            `Page seeding failed for ${ct} (${identifier}):\n =======================================================\n${errDetail}\n=======================================================`
          );
          failedCount++;
        }
      }

      await pruneRemovedEntries(app, ct, list);
    }

    await pruneMissingSingleTypes(app, contentTypes);
    app.log.info(
      `Seeding summary: ${seededCount} succeeded, ${failedCount} failed`
    );
  } catch (err) {
    const errDetail = formatSeedingError(err);
    app.log.error("Seeding content types failed:\n" + errDetail);
  }
}

module.exports = { seedContentTypes };
