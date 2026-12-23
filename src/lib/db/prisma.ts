import { PrismaClient } from "@prisma/client";
import { PrismaNeon, PrismaNeonHttp } from "@prisma/adapter-neon";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createHttpClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  const log: ("error" | "warn")[] =
    process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

  if (connectionString && !connectionString.includes("user:password@localhost")) {
    const adapter = new PrismaNeonHttp(connectionString, {});
    return new PrismaClient({ adapter, log });
  }

  return new PrismaClient({ log });
}

function createWsClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  const log: ("error" | "warn")[] =
    process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

  if (connectionString && !connectionString.includes("user:password@localhost")) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({ adapter, log });
  }

  return new PrismaClient({ log });
}

const baseClient = globalForPrisma.prisma ?? createHttpClient();
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = baseClient;
}

// Use stateless HTTP fetch (PrismaNeonHttp) for all regular queries so
// Cloudflare Workers stays well under its CPU & cross-request I/O limits,
// and spin up a fresh WebSocket PrismaNeon client only for $transaction.
export const prisma: PrismaClient = new Proxy(baseClient, {
  get(target, prop) {
    if (prop === "$transaction") {
      return async (
        arg: Parameters<PrismaClient["$transaction"]>[0],
        options?: Parameters<PrismaClient["$transaction"]>[1]
      ) => {
        const wsClient = createWsClient();
        try {
          if (typeof arg === "function") {
            return await wsClient.$transaction(arg, options);
          }
          return await wsClient.$transaction(arg);
        } finally {
          await wsClient.$disconnect().catch(() => {});
        }
      };
    }
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
