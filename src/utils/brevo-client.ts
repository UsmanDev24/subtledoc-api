import { BrevoClient, BrevoError, logging } from "@getbrevo/brevo";

const brevo = new BrevoClient({
  apiKey: process.env.BREVO_API_KEY!,
  logging: {
    level:
      process.env.NODE_ENV === "production"
        ? logging.LogLevel.Error
        : logging.LogLevel.Debug,
    logger: new logging.ConsoleLogger(),
  },
});

export async function sendEmail({
  subject,
  htmlContent,
  to: { email, name },
}: {
  subject: string;
  htmlContent: string;
  to: { email: string; name: string };
}) {
  try {
    const result = await brevo.transactionalEmails.sendTransacEmail({
      subject,
      htmlContent,
      sender: {
        name: process.env.BREVO_SENDER_NAME!,
        email: process.env.BREVO_SENDER_EMAIL!,
      },
      to: [{ email, name }],
    });
    console.log(result);
  } catch (err) {
    if (err instanceof BrevoError) {
      console.error(`API error ${err.statusCode}:`, err.message);
    } else console.error(err);
  }
}
export interface EmailAction {
  type: "button" | "otp" | "both";
  buttonText?: string;
  actionUrl?: string;
  otpCode?: string;
}

export interface TransactionalEmailOptions {
  /** Main title shown inside the email body */
  title: string;
  /** Optional recipient name for personalization */
  recipientName?: string;
  /** Main message body paragraph */
  bodyText: string;
  /** Action block details (link button, OTP code, or both) */
  action: EmailAction;
  /** Hidden inbox preview snippet (shown next to subject line) */
  preheaderText?: string;
  /** Expiration or security notice (e.g., "Code expires in 10 minutes") */
  noticeText?: string;
  /** App/Company name displayed in the header and footer */
  appName?: string;
}

export function generateHtml(
  type: string,
  otpCode?: string,
  url?: string,
  recipientName?: string,
): string {
  if (type === "button") {
    return generateTransactionalEmail({
      appName: process.env.APP_NAME,
      title: "Verify Your Email Address",
      recipientName,
      bodyText:
        "Thanks for signing up! Please click the button below to verify your account.",
      action: {
        type: "button",
        buttonText: "Verify Email Address",
        actionUrl: url,
      },
    });
  } else if (type === "sign-in") {
    return generateTransactionalEmail({
      appName: process.env.APP_NAME,
      title: "Your Single Use SignIn Code",
      recipientName,
      bodyText: "Use the single-use code below to complete your login attempt.",
      noticeText: "This code will expire in 10 minutes.",
      action: {
        type: "otp",
        otpCode: otpCode,
      },
    });
  } else if (type === "2FA") {
    return generateTransactionalEmail({
      appName: process.env.APP_NAME,
      title: "Your 2FA Verification Code",
      recipientName,
      bodyText: "Use the single-use code below to complete your login attempt.",
      noticeText: "This code will expire in 10 minutes.",
      action: {
        type: "otp",
        otpCode: otpCode,
      },
    });
  } else if (type === "email-verification") {
    return generateTransactionalEmail({
      appName: process.env.APP_NAME,
      title: "Your Email Verification Code",
      recipientName,
      bodyText: "Use the single-use code below to verify your email.",
      noticeText: "This code will expire in 10 minutes.",
      action: {
        type: "otp",
        otpCode: otpCode,
      },
    });
  } else {
    return generateTransactionalEmail({
      appName: process.env.APP_NAME,
      title: "Your Password Reset Verification Code",
      recipientName,
      bodyText: "Use the single-use code below to reset your password.",
      noticeText: "This code will expire in 10 minutes.",
      action: {
        type: "otp",
        otpCode: otpCode,
      },
    });
  }
}
export function generateTransactionalEmail(
  options: TransactionalEmailOptions,
): string {
  const {
    title,
    recipientName,
    bodyText,
    action,
    preheaderText = title,
    noticeText,
    appName = "Your App",
  } = options;

  // Render Action Block (Button, OTP, or both)
  let actionContent = "";

  if (action.type === "otp") {
    actionContent += `
    <div style="margin: 24px 0; text-align: center;">
      <div style="display: inline-block; background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 14px 28px; letter-spacing: 4px; font-family: 'Courier New', Courier, monospace; font-size: 28px; font-weight: 700; color: #0f172a; line-height: 1.2;">
        ${action.otpCode ?? ""}
      </div>
    </div>`;
  }

  if (action.type === "button") {
    actionContent += `
    <div style="margin: 24px 0; text-align: center;">
      <a href="${action.actionUrl ?? "#"}" target="_blank" style="display: inline-block; background-color: #2563eb; padding: 14px 24px; font-family: Arial, sans-serif; font-size: 14px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 6px; line-height: 1.4; -webkit-text-size-adjust: 100%;">
        ${action.buttonText ?? "Continue"}
      </a>
    </div>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <title>${title}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![if !mso]><!-->
  <style>
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; }
      .content-cell { padding: 22px !important; }
    }
  </style>
  <!--<![endif]-->
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: Arial, Helvetica, sans-serif; -webkit-font-smoothing: antialiased;">
  
  <!-- Preheader text (hidden snippet in inbox view) -->
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; color: transparent; font-size: 1px; line-height: 1px; width: 0;">
    ${preheaderText}
  </div>

  <!-- Outer Background Table -->
  <table border="0" cellpadding="0" cellspacing="0" width="100%" role="presentation" style="background-color: #f8fafc; table-layout: fixed;">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        
        <!-- Main Card Container -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" role="presentation" style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
          
          <!-- Header / Brand -->
          <tr>
            <td align="center" style="padding: 24px 28px; border-bottom: 1px solid #f1f5f9;">
              <span style="font-size: 18px; font-weight: 700; color: #0f172a; text-decoration: none;">${appName}</span>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td class="content-cell" style="padding: 28px; color: #334155; font-size: 14px; line-height: 1.65;">
              <h1 style="margin: 0 0 14px 0; font-size: 20px; font-weight: 700; line-height: 1.35; color: #0f172a; text-align: left;">
                ${title}
              </h1>

              ${recipientName ? `<p style="margin: 0 0 14px 0; line-height: 1.65;">Hello <strong>${recipientName}</strong>,</p>` : ""}

              <p style="margin: 0 0 14px 0; line-height: 1.65;">
                ${bodyText}
              </p>

              ${actionContent}

              ${
                noticeText
                  ? `<p style="margin: 16px 0 0 0; font-size: 13px; color: #64748b; line-height: 1.5; text-align: center;">
                      ${noticeText}
                    </p>`
                  : ""
              }

              ${
                action.actionUrl
                  ? `<hr style="border: none; border-top: 1px solid #f1f5f9; margin: 24px 0 16px 0;" />
                     <p style="margin: 0; font-size: 12px; color: #94a3b8; line-height: 1.5; word-break: break-all;">
                       If the button doesn't work, copy and paste this link into your browser:<br>
                       <a href="${action.actionUrl}" style="color: #2563eb;">${action.actionUrl}</a>
                     </p>`
                  : ""
              }
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 28px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; border-radius: 0 0 8px 8px; text-align: center; font-size: 12px; color: #94a3b8; line-height: 1.5;">
              <p style="margin: 0 0 6px 0;">&copy; ${new Date().getFullYear()} ${appName}. All rights reserved.</p>
              <p style="margin: 0;">If you didn't request this email, you can safely ignore it.</p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;
}
