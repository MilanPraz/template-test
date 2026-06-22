"use strict";

const DEFAULT_API_ACTIONS = ["find", "findOne"];

const CUSTOM_API_PERMISSIONS = {
  "api::message.message": ["create"],
  "api::setting.setting": ["find"],
};

const PLUGIN_PERMISSIONS = [
  "plugin::i18n.locales.listLocales",
  "plugin::upload.content-api.find",
  "plugin::upload.content-api.findOne",
  "plugin::navigation.client.render",
  "plugin::navigation.client.renderChild",
  "plugin::navigation.client.readAll",
];

const getApiContentTypes = (app) =>
  Object.keys(app.contentTypes).filter((uid) => uid.startsWith("api::"));

const generateApiPermissions = (uid) => {
  const apiName = uid.split("::")[1];

  const actions = CUSTOM_API_PERMISSIONS[uid] || DEFAULT_API_ACTIONS;

  return actions.map((action) => `api::${apiName}.${action}`);
};

const setPublicPermissions = async (app) => {
  try {
    const publicRole = await app
      .query("plugin::users-permissions.role")
      .findOne({ where: { type: "public" } });

    if (!publicRole) {
      throw new Error("Public role not found");
    }

    const existingPermissions = await app
      .query("plugin::users-permissions.permission")
      .findMany({
        where: { role: publicRole.id },
        select: ["action"],
      });

    const existingSet = new Set(existingPermissions.map((p) => p.action));

    const contentTypes = getApiContentTypes(app);

    console.log(contentTypes);

    const apiPermissions = contentTypes.flatMap((uid) =>
      generateApiPermissions(uid)
    );

    const allPermissions = [...apiPermissions, ...PLUGIN_PERMISSIONS];

    const createOps = allPermissions
      .filter((action) => !existingSet.has(action))
      .map((action) =>
        app.query("plugin::users-permissions.permission").create({
          data: {
            action,
            role: publicRole.id,
          },
        })
      );

    await Promise.all(createOps);

    app.log.info(`Public permissions updated: ${createOps.length} added`);
  } catch (error) {
    app.log.error("Error setting public role permissions:", error);
  }
};

const setNavigationPluginConfiguration = async (app) => {
  try {
    const pluginStore = app.store({
      environment: "",
      type: "plugin",
      name: "navigation",
    });

    const existing = (await pluginStore.get({ key: "config" })) || {};

    const enforced = {
      additionalFields: ["audience"],
      allowedLevels: 5,
    };

    await pluginStore.set({
      key: "config",
      value: {
        ...(typeof existing === "object" ? existing : {}),
        ...enforced,
      },
    });

    app.log.info("Navigation plugin config updated");
  } catch (error) {
    app.log.error("Error setting navigation plugin configuration:", error);
  }
};

module.exports = {
  setPublicPermissions,
  setNavigationPluginConfiguration,
};
