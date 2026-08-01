import { sendEmail, generateHtml } from "../src/utils/brevo-client";

await sendEmail({
  subject: "Verify Your Email Addreess",
  to: {
    email: process.env.TEST_EMAIL!,
    name: process.env.TESTING_DEV_NAME!,
  },
  htmlContent: generateHtml(
    "otp",
    "244243",
    "https://usman-ghani.dev",
    process.env.TESTING_DEV_NAME!,
  ),
});
// Run this and check if email reach or not
