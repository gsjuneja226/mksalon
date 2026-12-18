import { OtpPurpose } from "@prisma/client";
import { SALON_CONFIG } from "@/lib/config/salon";

export async function sendOtpEmail(
  email: string,
  code: string,
  purpose: OtpPurpose
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || `${SALON_CONFIG.name} <hello@mksalonandspa.com>`;
  const subject =
    purpose === OtpPurpose.LOGIN
      ? `Your sign-in code: ${code} · ${SALON_CONFIG.name}`
      : `Confirm your appointment: ${code} · ${SALON_CONFIG.name}`;

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.log(
        `\n[DEV EMAIL OTP] Purpose=${purpose} To=${email} Code=${code} (expires in 10 min)\n`
      );
      return;
    }
    throw new Error("Email provider (RESEND_API_KEY) is not configured.");
  }

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; color: #121616; background: #ffffff;">
      <p style="font-size: 13px; color: #2C4A4A; font-weight: 600; margin: 0 0 8px;">${SALON_CONFIG.name}</p>
      <h1 style="font-family: Georgia, serif; font-size: 28px; color: #2C4A4A; font-weight: 500; margin: 0 0 16px;">
        ${purpose === OtpPurpose.LOGIN ? "Your sign-in verification code" : "Verify your appointment"}
      </h1>
      <p style="font-size: 15px; line-height: 1.6; color: #525d5d; margin: 0 0 24px;">
        Enter this 6-digit code to continue. It expires in 10 minutes and can only be used once.
      </p>
      <div style="background: #F4DCDC; border-radius: 16px; padding: 20px; text-align: center; margin-bottom: 24px;">
        <span style="font-size: 32px; letter-spacing: 8px; font-weight: 600; color: #2C4A4A;">${code}</span>
      </div>
      <p style="font-size: 12px; color: #525d5d; margin: 0;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend failed: ${errText}`);
  }
}
