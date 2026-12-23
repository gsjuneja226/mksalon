import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Clearing bookings, customers, and technical logs (keeping services, staff, hours, and owner)...");

  await prisma.bookingItem.deleteMany({});
  await prisma.booking.deleteMany({});
  await prisma.waitlistEntry.deleteMany({});
  await prisma.walkInQueueEntry.deleteMany({});
  await prisma.bookingDraft.deleteMany({});
  await prisma.customerSession.deleteMany({});
  await prisma.otpCode.deleteMany({});
  await prisma.notificationLog.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.customer.deleteMany({});

  console.log("Done. Catalog, staff, working hours, and owner account were preserved.");
}

main()
  .catch((err) => {
    console.error("Failed to clear bookings:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
