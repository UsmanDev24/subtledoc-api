import { sendEmail } from "../src/utils/brevo-client";

await sendEmail({
  to: {
    email: process.env.TEST_EMAIL!,
    recipientName: process.env.TESTING_DEV_NAME!,
  },
  type: "password-reset",
  otpCode: "98278236"
});

// Run this and check if email reach or not
