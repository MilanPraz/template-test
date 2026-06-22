/**
 * news-letter-subscriber controller
 */

import { factories } from "@strapi/strapi";
import crypto from "crypto";

export default factories.createCoreController(
  "api::news-letter-subscriber.news-letter-subscriber",
  ({ strapi }) => ({
    async subscribe(ctx: any) {
      const { email, frist_name, last_name, metadata } = ctx.request.body;
      console.log("Subscription Request Body:", ctx.request.body);

      if (!email) {
        return ctx.badRequest("Email is required");
      }

      const normalizedEmail = email.trim().toLowerCase();

      const existingSubscriber = await strapi.db
        .query("api::news-letter-subscriber.news-letter-subscriber")
        .findOne({
          where: {
            email: normalizedEmail,
          },
        });

      console.log("Existing Subscriber:", existingSubscriber);

      if (existingSubscriber) {
        if (existingSubscriber.isSubscribed) {
          return ctx.send({
            message: "You are already subscribed.",
          });
        }

        await strapi.db
          .query("api::news-letter-subscriber.news-letter-subscriber")
          .update({
            where: {
              id: existingSubscriber.id,
            },
            data: {
              frist_name,
              last_name,
              isSubscribed: true,
              subscribedAt: new Date(),
              unsubscribedAt: null,
              metadata: metadata || existingSubscriber.metadata || {},
            },
          });

        return ctx.send({
          message: "Subscription reactivated successfully.",
        });
      }

      const token = crypto.randomBytes(32).toString("hex");

      await strapi.db
        .query("api::news-letter-subscriber.news-letter-subscriber")
        .create({
          data: {
            email: normalizedEmail,
            frist_name,
            last_name,
            token,
            isSubscribed: true,
            subscribedAt: new Date(),
            metadata: metadata || {},
          },
        });

      return ctx.send({
        message: "Subscribed successfully.",
      });
    },

    async unsubscribe(ctx: any) {
      const { token } = ctx.params;

      if (!token) {
        return ctx.badRequest("Unsubscribe token is required");
      }

      const subscriber = await strapi.db
        .query("api::news-letter-subscriber.news-letter-subscriber")
        .findOne({
          where: {
            token,
          },
        });

      if (!subscriber) {
        return ctx.notFound("Subscriber not found");
      }

      await strapi.db
        .query("api::news-letter-subscriber.news-letter-subscriber")
        .update({
          where: {
            id: subscriber.id,
          },
          data: {
            isSubscribed: false,
            unsubscribedAt: new Date(),
          },
        });

      return ctx.send({
        message: "You have been unsubscribed successfully.",
      });
    },
  })
);

