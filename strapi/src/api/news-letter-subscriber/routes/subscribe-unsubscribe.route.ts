"use strict";

module.exports = {
  routes: [
    {
      method: "POST",
      path: "/newsletter/subscribe",
      handler: "news-letter-subscriber.subscribe",
      config: {
        auth: false,
      },
    },
    {
      method: "GET",
      path: "/newsletter/unsubscribe/:token",
      handler: "news-letter-subscriber.unsubscribe",
      config: {
        auth: false,
      },
    },
  ],
};
