import crypto from "crypto";
import { NotificationStatus, WaitlistStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { SALON_CONFIG } from "@/lib/config/salon";

export async function sendLoggedEmail(params: {
  to: string;
  template: string;
  subject: string;
  html: string;
  relatedBookingId?: string;
}): Promise<boolean> {
  const log = await prisma.notificationLog.create({
    data: {
      channel: "EMAIL",
      recipient: params.to,
      template: params.template,
      subject: params.subject,
      status: NotificationStatus.PENDING,
      attempts: 1,
      relatedBookingId: params.relatedBookingId || null,
    },
  });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || `${SALON_CONFIG.name} <hello@mksalonandspa.com>`;

  try {
    if (!apiKey) {
      if (process.env.NODE_ENV !== "production") {
        console.log(
          `\n[DEV EMAIL] Template=${params.template} To=${params.to} Subject="${params.subject}"\n`
        );
      } else {
        throw new Error("RESEND_API_KEY missing in production");
      }
    } else {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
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
        throw new Error(await res.text());
      }
    }

    await prisma.notificationLog.update({
      where: { id: log.id },
      data: { status: NotificationStatus.SENT, sentAt: new Date() },
    });
    return true;
  } catch (err) {
    await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: NotificationStatus.FAILED,
        errorMessage: err instanceof Error ? err.message : "Unknown email error",
      },
    });
    return false;
  }
}

export function buildBookingEmailHtml(params: {
  heading: string;
  intro: string;
  reference: string;
  servicesLabel: string;
  dateTimeLabel: string;
  staffLabel: string;
  manageUrl?: string;
}): string {
  return `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px 24px; color: #121616; background: #ffffff;">
      <p style="font-size: 13px; color: #2C4A4A; font-weight: 600; margin: 0 0 8px;">${SALON_CONFIG.name}</p>
      <h1 style="font-family: Georgia, serif; font-size: 28px; color: #2C4A4A; font-weight: 500; margin: 0 0 14px;">${params.heading}</h1>
      <p style="font-size: 15px; line-height: 1.6; color: #525d5d; margin: 0 0 22px;">${params.intro}</p>
      <div style="background: #FBF7F6; border: 1px solid #E8E2E0; border-radius: 16px; padding: 20px; margin-bottom: 22px;">
        <p style="margin: 0 0 6px; font-size: 12px; color: #525d5d;">Reference: <strong>${params.reference}</strong></p>
        <p style="margin: 0 0 6px; font-size: 16px; color: #2C4A4A; font-weight: 600;">${params.servicesLabel}</p>
        <p style="margin: 0 0 4px; font-size: 14px; color: #121616;">${params.dateTimeLabel}</p>
        <p style="margin: 0; font-size: 14px; color: #525d5d;">Specialist: ${params.staffLabel}</p>
      </div>
      ${
        params.manageUrl
          ? `<p style="margin: 0 0 20px;"><a href="${params.manageUrl}" style="display: inline-block; background: #2C4A4A; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 999px; font-size: 14px; font-weight: 500;">Manage or reschedule</a></p>`
          : ""
      }
      <p style="font-size: 12px; color: #525d5d; margin: 0;">${SALON_CONFIG.address.full} · ${SALON_CONFIG.phone.display}</p>
    </div>
  `;
}

export async function notifyNextWaitlistCustomer(desiredDate: Date) {
  const nextEntry = await prisma.waitlistEntry.findFirst({
    where: {
      desiredDate,
      status: WaitlistStatus.WAITING,
    },
    include: { customer: true, service: true },
    orderBy: { createdAt: "asc" },
  });

  if (!nextEntry) return;

  const claimToken = crypto.randomBytes(20).toString("hex");
  const offerTokenHash = crypto.createHash("sha256").update(claimToken).digest("hex");
  const offerExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.waitlistEntry.update({
    where: { id: nextEntry.id },
    data: {
      status: WaitlistStatus.OFFERED,
      offerTokenHash,
      offerExpiresAt,
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const claimUrl = `${baseUrl}/book?service=${nextEntry.service.slug}&waitlist=${claimToken}`;

  await sendLoggedEmail({
    to: nextEntry.customer.email,
    template: "waitlist_offer",
    subject: `An opening is available on ${desiredDate.toISOString().slice(0, 10)} · ${SALON_CONFIG.name}`,
    html: buildBookingEmailHtml({
      heading: "A spot just opened up",
      intro: `Good news! An opening for ${nextEntry.service.name} is now available. You have 15 minutes to claim this spot online before it is offered to the next guest.`,
      reference: "WAITLIST-OFFER",
      servicesLabel: nextEntry.service.name,
      dateTimeLabel: desiredDate.toISOString().slice(0, 10),
      staffLabel: "Available specialist",
      manageUrl: claimUrl,
    }),
  });
}
