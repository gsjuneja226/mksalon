import { PrismaClient } from "@prisma/client";
import { PrismaNeon, PrismaNeonHttp } from "@prisma/adapter-neon";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let cachedHttpClient: PrismaClient | undefined;

function getDbUrl(): string | undefined {
  const url = process.env.DATABASE_URL;
  if (!url || url.includes("user:password@localhost")) return undefined;
  return url;
}

function getHttpClient(): PrismaClient {
  if (process.env.NODE_ENV !== "production" && globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }
  if (cachedHttpClient) return cachedHttpClient;

  const connectionString = getDbUrl();
  const log: ("error" | "warn")[] =
    process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

  if (connectionString) {
    const adapter = new PrismaNeonHttp(connectionString, {});
    const client = new PrismaClient({ adapter, log });
    cachedHttpClient = client;
    if (process.env.NODE_ENV !== "production") {
      globalForPrisma.prisma = client;
    }
    return client;
  }

  return new PrismaClient({ log });
}

function createWsClient(): PrismaClient {
  const connectionString = getDbUrl();
  const log: ("error" | "warn")[] =
    process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

  if (connectionString) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({ adapter, log });
  }

  return new PrismaClient({ log });
}

const NESTED_WRITE_KEYS = new Set([
  "create",
  "createMany",
  "connect",
  "connectOrCreate",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
  "set",
  "disconnect",
]);

function hasNestedWrite(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== "object" || depth > 2) return false;
  if (value instanceof Date || Array.isArray(value)) return false;

  for (const v of Object.values(value as Record<string, unknown>)) {
    if (!v || typeof v !== "object" || v instanceof Date || Array.isArray(v)) {
      continue;
    }
    for (const nestedKey of Object.keys(v as Record<string, unknown>)) {
      if (NESTED_WRITE_KEYS.has(nestedKey)) return true;
    }
  }
  return false;
}

function needsWsTransaction(method: string, args: unknown): boolean {
  if (method === "updateMany" || method === "updateManyAndReturn") return true;
  if (method !== "create" && method !== "update" && method !== "upsert" && method !== "delete") {
    return false;
  }
  if (!args || typeof args !== "object") return false;
  const record = args as Record<string, unknown>;
  if (record.include) return true;
  if (hasNestedWrite(record.data)) return true;
  if (hasNestedWrite(record.create)) return true;
  if (hasNestedWrite(record.update)) return true;
  return false;
}

// Route all reads and simple writes through a single stateless PrismaNeonHttp
// client (minimal CPU & no shared WebSocket pools on Cloudflare Workers), and
// transparently run operations that Prisma 6 wraps in an implicit transaction
// ($transaction, updateMany, include on writes, nested writes) through a
// short-lived PrismaNeon WebSocket client that disconnects immediately after.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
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

    if (typeof prop === "symbol" || prop.startsWith("$")) {
      const client = getHttpClient();
      const val = Reflect.get(client, prop, client);
      return typeof val === "function" ? val.bind(client) : val;
    }

    return new Proxy(
      {},
      {
        get(_modelTarget, methodProp) {
          const method = String(methodProp);
          return (...args: unknown[]) => {
            if (needsWsTransaction(method, args[0])) {
              return (async () => {
                const wsClient = createWsClient();
                try {
                  const delegate = Reflect.get(wsClient, prop, wsClient) as Record<
                    string,
                    (...a: unknown[]) => Promise<unknown>
                  >;
                  return await delegate[method](...args);
                } finally {
                  await wsClient.$disconnect().catch(() => {});
                }
              })();
            }
            const client = getHttpClient();
            const delegate = Reflect.get(client, prop, client) as Record<
              string,
              (...a: unknown[]) => unknown
            >;
            return delegate[method](...args);
          };
        },
      }
    );
  },
});
