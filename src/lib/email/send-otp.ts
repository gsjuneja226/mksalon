import { OtpPurpose } from "@prisma/client";
import { SALON_CONFIG } from "@/lib/config/salon";
import { sendMail } from "./mailer";

export async function sendOtpEmail(
  email: string,
  code: string,
  purpose: OtpPurpose
): Promise<void> {
  const subject =
    purpose === OtpPurpose.LOGIN
      ? `Your sign-in code: ${code} · ${SALON_CONFIG.name}`
      : `Confirm your appointment: ${code} · ${SALON_CONFIG.name}`;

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

  await sendMail({
    to: email,
    subject,
    html,
    devLogNote: `OTP=${code}`,
  });
}

export async function sendAdminOtpEmail(email: string, code: string): Promise<void> {
  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; color: #121616; background: #ffffff;">
      <p style="font-size: 13px; color: #2C4A4A; font-weight: 600; margin: 0 0 8px;">${SALON_CONFIG.name} · Owner Panel</p>
      <h1 style="font-family: Georgia, serif; font-size: 26px; color: #2C4A4A; font-weight: 500; margin: 0 0 16px;">
        Admin verification code
      </h1>
      <p style="font-size: 15px; line-height: 1.6; color: #525d5d; margin: 0 0 24px;">
        Your owner password was verified. Enter this 6-digit code to unlock the admin dashboard for the next 24 hours.
      </p>
      <div style="background: #F4DCDC; border-radius: 16px; padding: 20px; text-align: center; margin-bottom: 24px;">
        <span style="font-size: 32px; letter-spacing: 8px; font-weight: 600; color: #2C4A4A;">${code}</span>
      </div>
      <p style="font-size: 12px; color: #525d5d; margin: 0;">
        This code expires in 10 minutes. If you did not attempt to sign in to the owner panel, please change your password immediately.
      </p>
    </div>
  `;

  await sendMail({
    to: email,
    subject: `Admin verification code: ${code} · ${SALON_CONFIG.name}`,
    html,
    devLogNote: `ADMIN_OTP=${code}`,
  });
}
