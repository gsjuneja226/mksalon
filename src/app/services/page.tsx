import type { Metadata } from "next";
import { ServicesMenuClient } from "@/components/services/services-menu-client";
import { SALON_CONFIG } from "@/lib/config/salon";
import { getPublicCategories, getPublicServices } from "@/lib/db/public-data";

export const metadata: Metadata = {
  title: "Services",
  description: `Explore brow threading, brow lamination, classic and volume lash extensions, lash lifts, and restorative facials at ${SALON_CONFIG.name} in ${SALON_CONFIG.address.city}.`,
};

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const [categories, services] = await Promise.all([
    getPublicCategories(),
    getPublicServices(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:space-y-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <header className="max-w-2xl space-y-2">
        <h1 className="font-display text-3xl font-medium text-brand sm:text-5xl">
          Service menu
        </h1>
        <p className="text-sm text-text-muted sm:text-base">
          Every treatment is tailored to your features and skin barrier. {SALON_CONFIG.policies.paymentNote}
        </p>
      </header>

      <ServicesMenuClient categories={categories} services={services} />
    </div>
  );
}
