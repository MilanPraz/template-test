export default {
  async afterCreate(event: any) {
    try {
      const { result } = event;
      if (!result) return;

      if (!result.publishedAt) return;

      const {
        firstname,
        lastname,
        email,
        subject: messageSub,
        message,
        phone,
      } = result;
      if (!email || !message) return;

      const globalData = await strapi
        .documents("api::global.global")
        .findFirst({
          populate: {
            settings: {
              populate: ["email"],
            },
          },
        });

      const emailConfig = globalData?.settings?.email;
      if (!emailConfig?.emailTo) return;

      const subject =
        emailConfig.subject ||
        `New message from ${firstname ?? ""} ${lastname ?? ""}`;

      const htmlTemplate =
        emailConfig.html ||
        `<h2>New Contact Message</h2>
        <p><strong>Subject:</strong> <%= messageSub %></p>
        <p><strong>Name:</strong> <%= firstname %> <%= lastname %></p>
         <p><strong>Email:</strong> <%= email %></p>
         <% if (phone) { %>
           <p><strong>Phone:</strong> <%= phone %></p>
         <% } %>
         <p><strong>Message:</strong><br/><%= message %></p>`;

      const text = [
        "New Contact Message",
        "",
        `Subject: ${messageSub}`,
        "",
        `Name: ${firstname ?? ""} ${lastname ?? ""}`,
        `Email: ${email}`,
        phone ? `Phone: ${phone}` : "",
        "",
        "Message:",
        message,
      ]
        .filter(Boolean)
        .join("\n");

      await strapi
        .plugin("email")
        .service("email")
        .sendTemplatedEmail(
          {
            to: emailConfig.emailTo,
            from: emailConfig.emailFrom || "info@example.com",
            replyTo: email,
          },
          {
            subject,
            html: htmlTemplate,
            text,
          },
          {
            firstname,
            lastname,
            email,
            phone,
            message,
            messageSub,
          }
        );
    } catch (error) {
      console.error("Email failed:", error);
    }
  },
};
