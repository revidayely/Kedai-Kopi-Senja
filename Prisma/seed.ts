
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

const adapter = new PrismaMariaDb({
  host: process.env.DATABASE_HOST!,
  port: Number(process.env.DATABASE_PORT ?? 3306),
  user: process.env.DATABASE_USER!,
  password: process.env.DATABASE_PASSWORD!,
  database: process.env.DATABASE_NAME!,
  connectionLimit: 5,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const managerUsername =
    process.env.SEED_MANAGER_USERNAME || "manager";

  const cashierUsername =
    process.env.SEED_CASHIER_USERNAME || "kasir";

  const managerPassword = process.env.SEED_MANAGER_PASSWORD;
  const cashierPassword = process.env.SEED_CASHIER_PASSWORD;

  if (!managerPassword || !cashierPassword) {
    throw new Error(
      "Password akun staf belum diatur di file .env"
    );
  }

  const managerHash = await bcrypt.hash(managerPassword, 10);
  const cashierHash = await bcrypt.hash(cashierPassword, 10);

  await prisma.user.upsert({
    where: { username: managerUsername },
    update: {
      name: "Manajer CafeSenja",
      passwordHash: managerHash,
      role: "manager",
    },
    create: {
      name: "Manajer CafeSenja",
      username: managerUsername,
      phone: null,
      passwordHash: managerHash,
      role: "manager",
    },
  });

  await prisma.user.upsert({
    where: { username: cashierUsername },
    update: {
      name: "Kasir CafeSenja",
      passwordHash: cashierHash,
      role: "cashier",
    },
    create: {
      name: "Kasir CafeSenja",
      username: cashierUsername,
      phone: null,
      passwordHash: cashierHash,
      role: "cashier",
    },
  });

  console.log("Seeder akun staf berhasil dijalankan!");
}

main()
  .catch((error) => {
    console.error("Seeder gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
