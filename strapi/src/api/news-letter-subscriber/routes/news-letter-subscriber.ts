"use strict";

const { createCoreRouter } = require("@strapi/strapi").factories;

module.exports = createCoreRouter(
  "api::news-letter-subscriber.news-letter-subscriber"
);

