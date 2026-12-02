/**
 * Seed script to create test users for all roles
 * Run with: npx tsx src/seedTestUsers.ts
 */

import "dotenv/config";
import { requireMongoDb } from "./mongo";
import { hashPassword, normalizeEmail } from "./password";
import { ObjectId } from "mongodb";

interface TestUser {
  email: string;
  password: string;
  name: string;
  role: "admin" | "manager" | "finance" | "consultant" | "user";
  description: string;
}

const TEST_USERS: TestUser[] = [
  {
    email: "admin@nexcore.test",
    password: "Admin@123",
    name: "Admin User",
    role: "admin",
    description: "Full system administrator with all permissions",
  },
  {
    email: "manager@nexcore.test",
    password: "Manager@123",
    name: "Manager User",
    role: "manager",
    description: "Manager with access to team utilization and time entries",
  },
  {
    email: "finance@nexcore.test",
    password: "Finance@123",
    name: "Finance User",
    role: "finance",
    description: "Finance role with access to revenue and billing data",
  },
  {
    email: "consultant@nexcore.test",
    password: "Consultant@123",
    name: "Consultant User",
    role: "consultant",
    description: "Consultant who can manage their own time entries",
  },
  {
    email: "user@nexcore.test",
    password: "User@123",
    name: "Basic User",
    role: "user",
    description: "Basic user with limited permissions",
  },
];

async function seedTestUsers() {
  console.log("Seeding test users...");

  try {
    const db = await requireMongoDb();
    const usersCollection = db.collection("users");

    for (const testUser of TEST_USERS) {
      const normalized = normalizeEmail(testUser.email);
      const existing = await usersCollection.findOne({ email: normalized });

      if (existing) {
        console.log(
          `[skip] ${testUser.name} (${testUser.role}) - already exists`
        );
        continue;
      }

      const { hash, salt } = hashPassword(testUser.password);
      const now = new Date();
      const openId = `seed_${testUser.role}_${Date.now()}_${Math.random().toString(36).slice(2)}`;

      await usersCollection.insertOne({
        _id: new ObjectId(),
        openId,
        name: testUser.name,
        email: normalized,
        passwordHash: hash,
        passwordSalt: salt,
        status: "active",
        loginMethod: "password",
        role: testUser.role,
        consultantId: null,
        createdAt: now,
        updatedAt: now,
        lastSignedIn: now,
      });

      console.log(
        `[created] ${testUser.name} (${testUser.role}) - ${testUser.email}`
      );
    }

    console.log("Test user seeding complete.");
  } catch (error) {
    console.error("Error seeding test users:", error);
    process.exit(1);
  }

  process.exit(0);
}

seedTestUsers();
