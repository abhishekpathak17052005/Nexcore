import "dotenv/config";
import { promoteOrCreateSuperadmin } from "./db";
import { getMongoClient } from "./mongo";

export async function ensureConfiguredSuperadmin(): Promise<void> {
  const email = process.env.SUPERADMIN_EMAIL?.trim();
  if (!email) return;

  const password = process.env.SUPERADMIN_PASSWORD?.trim();
  const name = process.env.SUPERADMIN_NAME?.trim();

  const user = await promoteOrCreateSuperadmin({
    email,
    password: password || undefined,
    name: name || undefined,
    resetPasswordIfExists: false,
  });

  console.log(
    `[Nexcore] Configured superadmin active: ${user.email} (${user.id})`
  );
}

async function runCli() {
  const email = process.argv[2]?.trim() || process.env.SUPERADMIN_EMAIL?.trim();
  const password =
    process.argv[3]?.trim() || process.env.SUPERADMIN_PASSWORD?.trim();
  const name = process.argv[4]?.trim() || process.env.SUPERADMIN_NAME?.trim();

  if (!email) {
    console.error(
      "Usage: npm --prefix backend run db:seed-superadmin -- <email> [password] [name]\nOr set SUPERADMIN_EMAIL (and SUPERADMIN_PASSWORD for new accounts)."
    );
    process.exitCode = 1;
    return;
  }

  const user = await promoteOrCreateSuperadmin({
    email,
    password: password || undefined,
    name: name || undefined,
    resetPasswordIfExists: Boolean(password),
  });

  console.log(
    `Superadmin provisioned: ${user.name ?? "Superadmin"} <${user.email}> (id=${user.id})`
  );
}

const invokedDirectly =
  typeof process !== "undefined" && process.argv[1]?.includes("seedSuperadmin");

if (invokedDirectly) {
  runCli()
    .catch(err => {
      console.error("Failed to provision superadmin:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      const client = await getMongoClient();
      await client?.close();
    });
}
