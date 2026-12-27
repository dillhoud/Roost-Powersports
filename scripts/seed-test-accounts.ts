/**
 * Creates the beta test accounts described in docs/BETA_TESTING.md. Safe to re-run: it
 * deletes and recreates only dealers whose email ends in @roost.test.
 *
 *   ALLOW_TEST_ACCOUNTS=1 TEST_PASSWORD='choose-one-10+' npx tsx scripts/seed-test-accounts.ts
 *
 * Refuses to run on Vercel production. Use a preview database or your local one.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/passwords";

if (process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production") {
  console.error("Refusing: this is production. Test accounts belong in a preview or local database.");
  process.exit(1);
}
if (process.env.ALLOW_TEST_ACCOUNTS !== "1") {
  console.error("Set ALLOW_TEST_ACCOUNTS=1 to confirm you're pointing at a test database.");
  process.exit(1);
}
const PASSWORD = process.env.TEST_PASSWORD ?? "";
if (PASSWORD.length < 10) {
  console.error("Set TEST_PASSWORD (10+ characters). Every test login uses it.");
  process.exit(1);
}

const prisma = new PrismaClient();
const MODELS: [string, string, string, number][] = [
  ["snowmobile", "Ski-Doo", "Summit X", 18999],
  ["snowmobile", "Polaris", "RMK Khaos", 17499],
  ["snowmobile", "Arctic Cat", "Riot 600", 13999],
  ["atv", "Can-Am", "Outlander 700", 10999],
  ["sxs", "Polaris", "RZR XP 1000", 24999],
];

const base = { phone: "403-555-0100", street: "100 Test Trail", postalCode: "T2P 1J9", nearestCity: "Calgary", city: "Calgary", province: "AB", website: "https://roost.test", about: "Test dealership for the Roost beta. Not a real business; created by scripts/seed-test-accounts.ts.", hours: [{ open: "09:00", close: "17:00" }, { open: "09:00", close: "17:00" }, { open: "09:00", close: "17:00" }, { open: "09:00", close: "17:00" }, { open: "09:00", close: "17:00" }, { open: "10:00", close: "14:00" }, null] as Prisma.InputJsonValue };

function units(n: number, opts: { published?: boolean; incomplete?: boolean } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const [category, make, model, price] = MODELS[i % MODELS.length];
    return {
      category, make, model,
      year: 2024 + (i % 3),
      condition: i % 4 === 0 ? "new" : "used",
      price: opts.incomplete && i % 2 ? 0 : price - (i % 7) * 250,
      usage: i % 4 === 0 ? 0 : 400 + i * 37,
      stockNumber: `T-${String(i + 1).padStart(4, "0")}`,
      description: opts.incomplete ? "" : `${2024 + (i % 3)} ${make} ${model} in good condition. Test unit ${i + 1}.`,
      photos: [] as string[],
      status: opts.published ? ("published" as const) : ("draft" as const),
    };
  });
}

async function main() {
  const hash = await hashPassword(PASSWORD);
  const gone = await prisma.dealer.deleteMany({ where: { email: { endsWith: "@roost.test" } } });
  await prisma.dealerUser.deleteMany({ where: { email: { endsWith: "@roost.test" } } });
  if (gone.count) console.log(`Removed ${gone.count} earlier test dealers.`);

  const make = (slug: string, name: string, email: string, extra: Partial<Prisma.DealerCreateInput> = {}) =>
    prisma.dealer.create({ data: { ...base, slug: `test-${slug}`, name: `TEST ${name}`, email, passwordHash: hash, registeredAt: new Date(), status: "beta", active: true, ...extra } });

  await make("single", "Single Location Sleds", "single@roost.test", { listings: { create: units(6, { published: true }) } });
  await make("multi", "Multi Location Powersports", "multi@roost.test", {
    locations: { create: [{ name: "Red Deer lot", city: "Red Deer", province: "AB" }, { name: "Edmonton South", city: "Edmonton", province: "AB" }] },
    listings: { create: units(8, { published: true }) },
  });
  const staffed = await make("staff", "Staffed Motorsports", "owner-staff@roost.test", { listings: { create: units(4, { published: true }) } });
  for (const role of ["manager", "salesperson", "inventory", "read_only"] as const) {
    await prisma.dealerUser.create({ data: { dealerId: staffed.id, email: `${role.replace("_", "")}@roost.test`, name: `Test ${role}`, role, passwordHash: hash } });
  }
  await make("large", "Large Inventory Outdoors", "large@roost.test", { listings: { create: units(400, { published: true }) } });
  await make("incomplete", "Incomplete Data Rec", "incomplete@roost.test", { about: "", phone: "", street: "", website: "", hours: [], listings: { create: units(5, { incomplete: true }) } });
  await make("badcsv", "Bad CSV Cycles", "badcsv@roost.test", { about: "", hours: [] });
  await make("suspended", "Suspended Sleds", "suspended@roost.test", { status: "suspended", active: false, listings: { create: units(3, { published: true }) } });
  await make("invited", "Invited Not Joined", "invited@roost.test", { status: "invited", active: false, passwordHash: null, registeredAt: null, invitedAt: new Date() });

  console.log("Test accounts ready. Log in at /dealer/login with TEST_PASSWORD:");
  console.log("  single@roost.test · multi@roost.test · owner-staff@roost.test (+ manager@, salesperson@, inventory@, readonly@)");
  console.log("  large@roost.test (400 units) · incomplete@roost.test · badcsv@roost.test (upload docs/test-data/bad-inventory.csv)");
  console.log("  suspended@roost.test (should be refused) · invited@roost.test (needs an invitation link: resend it from admin)");
  console.log("Admin: /admin/login with ADMIN_PASSWORD.");
}

main().finally(() => prisma.$disconnect());
