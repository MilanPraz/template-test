export default ({ env }) => ({
  url: env("PUBLIC_URL"),
  proxy: true,
  admin: {
    url: "/admin",
    serveAdminPanel: true,
  },
  host: env("HOST", "0.0.0.0"),
  port: env.int("PORT", 1337),
  app: {
    keys: env.array("APP_KEYS") || ["tobemodified1", "tobemodified2"],
  },
  autoOpen: false,
});