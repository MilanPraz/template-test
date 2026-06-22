export default ({ env }) => ({
  navigation: {
    enabled: true,
    config: {
      additionalFields: ["audience"],
      allowedLevels: 5,
    },
  },

  ...(env("RESEND_API_KEY")
    ? {
        email: {
          config: {
            provider: "strapi-provider-email-resend",
            providerOptions: {
              apiKey: env("RESEND_API_KEY"),
            },
            settings: {
              defaultFrom: "xSite <info@beeaver.co>",
              defaultReplyTo: "xSite <info@beeaver.co>",
            },
          },
        },
      }
    : {}),
});
