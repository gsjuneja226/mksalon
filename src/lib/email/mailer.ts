import nodemailer from "nodemailer";
import { SALON_CONFIG } from "@/lib/config/salon";

/**
 * Sends a transactional email using Gmail SMTP (Nodemailer + App Password)
 * when configured, falling back to Resend or dev console logging.
 */
export async function sendMail(params: {
  to: string;
  subject: string;
  html: string;
  devLogNote?: string;
}): Promise<void> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();

  if (gmailUser && gmailPass) {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    await transporter.sendMail({
      from: `${SALON_CONFIG.name} <${gmailUser}>`,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    return;
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from =
      process.env.EMAIL_FROM || `${SALON_CONFIG.name} <onboarding@resend.dev>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend failed: ${await res.text()}`);
    }
    return;
  }

  if (process.env.NODE_ENV !== "production") {
    console.log(
      `\n[DEV EMAIL] To=${params.to} Subject="${params.subject}"${
        params.devLogNote ? ` (${params.devLogNote})` : ""
      }\n`
    );
    return;
  }

  throw new Error(
    "Email provider is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD (or RESEND_API_KEY)."
  );
}
