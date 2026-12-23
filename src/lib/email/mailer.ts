import { SALON_CONFIG } from "@/lib/config/salon";

/**
 * Sends a transactional email via Resend HTTP API (Cloudflare Workers compatible),
 * falling back to dev console logging when unconfigured locally.
 */
export async function sendMail(params: {
  to: string;
  subject: string;
  html: string;
  devLogNote?: string;
}): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from =
      process.env.EMAIL_FROM?.trim() ||
      `${SALON_CONFIG.name} <onboarding@resend.dev>`;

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
    "Email provider is not configured. Set RESEND_API_KEY and EMAIL_FROM."
  );
}
