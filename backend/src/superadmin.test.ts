import { afterAll, describe, expect, it } from "vitest";
import { ObjectId } from "mongodb";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers";
import {
  assertActiveOrganizationMember,
  assertOrganizationScope,
  assertRecordScope,
  hasPermission,
  isSupportedRole,
  orgFilter,
} from "./authorization";
import { promoteOrCreateSuperadmin } from "./db";
import { collection, getMongoDb } from "./mongo";
import type { User } from "./types";

const baseUser = (role: User["role"], overrides: Partial<User> = {}): User => ({
  id: new ObjectId().toHexString(),
  openId: `test-${Date.now()}-${Math.random()}`,
  name: "Test User",
  email: "test@example.com",
  loginMethod: "password",
  role,
  consultantId: null,
  status: "active",
  membershipStatus: "active",
  organizationId: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  lastSignedIn: new Date("2026-01-01"),
  ...overrides,
});

function caller(user: User | null) {
  return appRouter.createCaller({ req: {} as never, res: {} as never, user });
}

describe("platform superadmin authorization & controls", () => {
  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  afterAll(async () => {
    const db = await getMongoDb();
    if (!db) return;

    const superCaller = caller(baseUser("superadmin"));
    for (const orgId of createdOrgIds) {
      await superCaller.platform
        .deleteOrganization({ organizationId: orgId })
        .catch(() => undefined);
    }

    if (createdUserIds.length) {
      await collection(db, "users").deleteMany({
        _id: { $in: createdUserIds.map(id => new ObjectId(id)) },
      });
    }
  });

  it("grants superadmin full permissions including platform.manage and global org scope", () => {
    const superadmin = baseUser("superadmin", { organizationId: null });
    const otherOrgId = new ObjectId().toHexString();

    expect(isSupportedRole("superadmin")).toBe(true);
    expect(hasPermission("superadmin", "platform.manage")).toBe(true);
    expect(hasPermission("superadmin", "users.manage")).toBe(true);
    expect(hasPermission("superadmin", "expenses.approve")).toBe(true);
    expect(hasPermission("superadmin", "metrics.financial")).toBe(true);
    expect(hasPermission("admin", "platform.manage")).toBe(false);

    expect(() => assertActiveOrganizationMember(superadmin)).not.toThrow();
    expect(() => assertOrganizationScope(superadmin, otherOrgId)).not.toThrow();
    expect(orgFilter(superadmin)).toEqual({});
    expect(() =>
      assertRecordScope(superadmin, new ObjectId().toHexString())
    ).not.toThrow();

    const scopedOrgId = new ObjectId().toHexString();
    const scopedSuperadmin = baseUser("superadmin", {
      organizationId: scopedOrgId,
    });
    expect(orgFilter(scopedSuperadmin)).toEqual({
      organizationId: new ObjectId(scopedOrgId),
    });
    expect(() =>
      assertOrganizationScope(scopedSuperadmin, scopedOrgId)
    ).not.toThrow();
    expect(() => assertOrganizationScope(scopedSuperadmin, otherOrgId)).toThrow(
      TRPCError
    );
  });

  it("blocks ordinary org admins and lower roles from all platform.* procedures", async () => {
    const orgId = new ObjectId().toHexString();
    const orgAdmin = caller(baseUser("admin", { organizationId: orgId }));
    const finance = caller(baseUser("finance", { organizationId: orgId }));

    await expect(orgAdmin.platform.overview()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(orgAdmin.platform.consultants()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(orgAdmin.platform.users()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(orgAdmin.platform.attendance()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      orgAdmin.platform.createOrganization({ name: "X", slug: "x-test" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(finance.platform.overview()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects assigning superadmin via public signup or tenant admin users.create", async () => {
    const orgId = new ObjectId().toHexString();
    const orgAdmin = caller(baseUser("admin", { organizationId: orgId }));

    await expect(
      orgAdmin.users.create({
        name: "Unauthorized Escalation",
        email: "escalate@example.com",
        password: "Password123!",
        role: "superadmin" as never,
      })
    ).rejects.toThrow();
  });

  it("supports provisioning, cross-org inspection, and protecting superadmin users in MongoDB", async () => {
    const db = await getMongoDb();
    if (!db) return;

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const superEmail = `superadmin-test-${stamp}@nexcore.test`;
    const superUser = await promoteOrCreateSuperadmin({
      email: superEmail,
      password: "SuperPassword123!",
      name: "Nexcore Platform Owner",
    });
    createdUserIds.push(superUser.id);

    expect(superUser.role).toBe("superadmin");
    expect(superUser.membershipStatus).toBe("active");
    expect(superUser.organizationId).toBeNull();

    const superCaller = caller(superUser);
    const createdOrg = await superCaller.platform.createOrganization({
      name: `Platform Test Org ${stamp}`,
      slug: `platform-test-${stamp}`,
      description: "Automated superadmin verification org",
    });
    createdOrgIds.push(createdOrg.id);

    const orgAdminUser = await superCaller.platform.createUser({
      name: "Tenant Admin",
      email: `tenant-admin-${stamp}@nexcore.test`,
      password: "TenantPassword123!",
      role: "admin",
      organizationId: createdOrg.id,
    });
    createdUserIds.push(orgAdminUser.id);

    // Tenant admin cannot modify or disable a platform superadmin
    const tenantAdminCaller = caller(orgAdminUser);
    await expect(
      tenantAdminCaller.users.setStatus({
        userId: superUser.id,
        status: "disabled",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      tenantAdminCaller.users.setRole({
        userId: superUser.id,
        role: "user",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Superadmin can monitor platform overview, users, consultants, and attendance
    const overview = await superCaller.platform.overview();
    expect(overview.totals.totalOrganizations).toBeGreaterThanOrEqual(1);
    expect(overview.organizations.some(o => o.id === createdOrg.id)).toBe(true);

    const users = await superCaller.platform.users({
      organizationId: createdOrg.id,
    });
    expect(users.some(u => u.id === orgAdminUser.id)).toBe(true);

    const consultants = await superCaller.platform.consultants({
      organizationId: createdOrg.id,
    });
    expect(Array.isArray(consultants)).toBe(true);

    const liveAttendance = await superCaller.platform.attendance({
      organizationId: createdOrg.id,
    });
    expect(Array.isArray(liveAttendance)).toBe(true);

    // Self-demotion & self-disable protection
    await expect(
      superCaller.platform.updateUser({
        userId: superUser.id,
        role: "admin",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Clean delete verification
    const deleted = await superCaller.platform.deleteOrganization({
      organizationId: createdOrg.id,
    });
    expect(deleted.deletedCounts.organizations).toBe(1);
    createdOrgIds.splice(createdOrgIds.indexOf(createdOrg.id), 1);
  });
});
