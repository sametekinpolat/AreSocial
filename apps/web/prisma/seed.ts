import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client";

// Prisma 7: the client is generated into src/generated/prisma and needs a
// driver adapter (same setup as src/lib/prisma.ts).
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const ADMIN_EMAIL = "sametpolat22@istanbularel.edu.tr";

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL }, select: { id: true } });

  if (existing) {
    // Already provisioned: change nothing and print no password, because a
    // new one would never be saved and the printed value wouldn't work.
    await prisma.globalModerator.upsert({
      where: { userId: existing.id },
      update: {},
      create: { userId: existing.id, permissions: {} },
    });
    console.log(`\nAdmin ${ADMIN_EMAIL} is already provisioned. Nothing changed.\n`);
    return;
  }

  // Generate a random one-time password. Never committed to source control —
  // it is printed to stdout once so the admin can sign in and then replace it.
  const tempPassword = crypto.randomBytes(12).toString("base64url");
  const hash = await bcrypt.hash(tempPassword, 12);

  await prisma.user.create({
    data: {
      email: ADMIN_EMAIL,
      username: "sep",
      name: "Samet Polat",
      emailVerified: new Date(),
      passwordHash: hash,
      mustSetPassword: true,
      globalMod: { create: { permissions: {} } },
    },
  });

  console.log("\n================================================");
  console.log("  Admin seeded successfully.");
  console.log(`  Email   : ${ADMIN_EMAIL}`);
  console.log(`  Password: ${tempPassword}`);
  console.log("  Sign in with this password once — you will be");
  console.log("  redirected to /onboarding/set-password to set");
  console.log("  a permanent one.");
  console.log("================================================\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
