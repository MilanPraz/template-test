"use strict";

const { createStrapi, compileStrapi } = require("@strapi/strapi");

async function main() {
  try {
    const appContext = await compileStrapi();
    const app = await createStrapi(appContext).load();

    const rawToken = process.env.TOKEN;

    if (!rawToken) {
      throw new Error("TOKEN env variable is required");
    }
    const name = "xsite-full-access";

    if (!rawToken) {
      throw new Error("TOKEN env variable is required");
    }

    const hashedToken = await app.service("admin::api-token").hash(rawToken);

    const existing = await app.db.query("admin::api-token").findOne({
      where: { name },
    });

    if (existing) {
      await app.db.query("admin::api-token").update({
        where: { id: existing.id },
        data: {
          accessKey: hashedToken,
        },
      });
    } else {
      await app.db.query("admin::api-token").create({
        data: {
          name,
          description: "Deterministic token (org + project based)",
          type: "full-access",
          accessKey: hashedToken,
          expiresAt: null,
          lifespan: null,
        },
      });
    }

    await app.destroy();
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
