import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { ObjectId } from "mongodb";
import { appRouter } from "./routers";
import { requireMongoDb, collection, type MongoOrganization, type MongoUser, type AttendanceDocument, type ClientDocument, type ProjectDocument, type ConsultantDocument } from "./mongo";
import type { User } from "./types";

const TEST_ORG_ID = new ObjectId().toHexString();

const createTestUser = (role: "admin" | "manager" | "finance" | "consultant", overrides?: Partial<User>): User => ({
  id: new ObjectId().toHexString(),
  openId: `test-${role}-${Date.now()}-${Math.random()}`,
  name: `Test ${role}`,
  email: `${role}-${Date.now()}@nexcore.test`,
  loginMethod: null,
  role,
  status: "active",
  organizationId: TEST_ORG_ID,
  membershipStatus: "active",
  consultantId: role === "consultant" ? new ObjectId().toHexString() : null,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
  ...overrides,
});

describe("New Features Integration: Invoicing, Budget Caps, Alerts, Expenses, Copilot & Weekly Grid", () => {
  let adminCaller: ReturnType<typeof appRouter.createCaller>;
  let consultantCaller: ReturnType<typeof appRouter.createCaller>;
  let supervisorCaller: ReturnType<typeof appRouter.createCaller>;

  let testClient: any;
  let testProject: any;
  let testConsultantId: string;
  let adminUser: User;
  let consultantUser: User;
  let supervisorUser: User;

  beforeAll(async () => {
    const db = await requireMongoDb();
    const orgOid = new ObjectId(TEST_ORG_ID);

    testConsultantId = new ObjectId().toHexString();
    adminUser = createTestUser("admin");
    consultantUser = createTestUser("consultant", { consultantId: testConsultantId });
    supervisorUser = createTestUser("manager");

    await collection<MongoOrganization>(db, "organizations").insertOne({
      _id: orgOid,
      name: "Feature Test Practice Inc",
      slug: `feature-test-${Date.now()}`,
      createdBy: new ObjectId(adminUser.id),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const dummyReqRes = { req: { headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any, res: { cookie: () => {}, clearCookie: () => {} } as any };
    adminCaller = appRouter.createCaller({ ...dummyReqRes, user: adminUser });
    consultantCaller = appRouter.createCaller({ ...dummyReqRes, user: consultantUser });
    supervisorCaller = appRouter.createCaller({ ...dummyReqRes, user: supervisorUser });

    // Seed consultant document
    await collection<ConsultantDocument>(db, "consultants").insertOne({
      _id: new ObjectId(testConsultantId),
      organizationId: orgOid,
      employeeCode: `C-${Date.now().toString().slice(-4)}`,
      firstName: "Alex",
      lastName: "Morales",
      email: `alex-${Date.now()}@test.com`,
      role: "Solutions Architect",
      department: "Cloud Practice",
      employmentStatus: "Active",
      weeklyCapacityHours: 40,
      billingRate: 200,
      currency: "USD",
      startDate: "2026-01-01",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Create client & project with budget caps
    testClient = await adminCaller.clients.create({
      clientCode: `CL-${Date.now().toString().slice(-4)}`,
      name: "Apex Global Finance",
      defaultCurrency: "USD",
      status: "Active",
    });

    testProject = await adminCaller.projects.create({
      clientId: testClient.id,
      name: "Core Ledger Modernization",
      status: "Active",
      billingCurrency: "USD",
      budgetCapHours: 50,
      budgetCapAmount: 10000,
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    });
  });

  // 1. Weekly Grid Timesheet Save & Submit
  it("Weekly Grid: batch upserts draft hours and submits for approval", async () => {
    const weeklyInput = {
      consultantId: testConsultantId,
      weekStartDate: "2026-11-23",
      weekEndDate: "2026-11-29",
      entries: [
        {
          clientId: testClient.id,
          projectId: testProject.id,
          workDate: "2026-11-23",
          hours: 8,
          description: "Architecture discovery session",
          billingClassification: "Billable" as const,
        },
        {
          clientId: testClient.id,
          projectId: testProject.id,
          workDate: "2026-11-24",
          hours: 6,
          description: "Database partitioning design",
          billingClassification: "Billable" as const,
        },
      ],
      submitAll: true,
    };

    const result = await consultantCaller.timeEntries.saveWeekly(weeklyInput);
    expect(result.savedCount).toBe(2);
    expect(result.submittedCount).toBe(2);

    // Verify entries exist and are in Submitted state
    const list = await consultantCaller.timeEntries.list({ projectId: testProject.id, page: 1, pageSize: 10 });
    expect(list.total).toBe(2);
    expect(list.items[0]?.status).toBe("Submitted");
  });

  // 2. Project Budget Governance & Burn Summaries
  it("Project Budget Caps: computes live burn percentages and status alerts", async () => {
    // Approve the 14 hours of work using supervisor
    const list = await supervisorCaller.timeEntries.list({ projectId: testProject.id, status: "Submitted", page: 1, pageSize: 10 });
    for (const item of list.items) {
      await supervisorCaller.timeEntries.approve({ id: item.id });
    }

    const summaries = await adminCaller.projects.budgetSummaries();
    const projectSummary = summaries.find((s) => s.projectId === testProject.id);

    expect(projectSummary).toBeDefined();
    expect(projectSummary?.approvedBillableHours).toBe(14);
    expect(projectSummary?.budgetCapHours).toBe(50);
    // 14 / 50 = 28% burn rate
    expect(projectSummary?.hoursBurnPercent).toBe(28);
    expect(projectSummary?.status).toBe("NORMAL");
  });

  // 3. Operational Alert Center
  it("Alert Center: consolidates operational governance alerts", async () => {
    const alerts = await adminCaller.alerts.operational();
    expect(Array.isArray(alerts)).toBe(true);
    // Alerts schema check
    for (const alert of alerts) {
      expect(alert).toHaveProperty("id");
      expect(alert).toHaveProperty("category");
      expect(alert).toHaveProperty("title");
      expect(alert).toHaveProperty("message");
      expect(alert).toHaveProperty("severity");
    }
  });

  // 4. Invoicing Engine
  it("Invoicing: generates client invoice from approved timesheets and computes ledger metrics", async () => {
    const generated = await adminCaller.invoices.generateFromTime({
      clientId: testClient.id,
      projectId: testProject.id,
      from: "2026-11-01",
      to: "2026-11-30",
      issueDate: "2026-11-25",
      dueDate: "2026-12-25",
    });

    expect(generated.invoiceNumber).toMatch(/^INV-/);
    expect(generated.clientId).toBe(testClient.id);
    expect(generated.items.length).toBeGreaterThanOrEqual(1);
    expect(generated.total).toBeGreaterThan(0);

    const metrics = await adminCaller.invoices.metrics();
    expect(metrics).toHaveProperty("currencies");
    expect(metrics).toHaveProperty("counts");
  });

  // 5. Expense Tracking & Anti-Self-Approval
  it("Expenses: records project disbursement, enforces anti-self-approval, and supports manager review", async () => {
    const expense = await consultantCaller.expenses.create({
      clientId: testClient.id,
      projectId: testProject.id,
      expenseDate: "2026-11-24",
      category: "Travel",
      description: "Flight to client site for design kickoff",
      amount: 450.75,
      currency: "USD",
      isBillable: true,
      isReimbursable: true,
    });

    expect(expense.status).toBe("Draft");
    expect(expense.amount).toBe(450.75);

    // Submit expense
    const submitted = await consultantCaller.expenses.submit({ id: expense.id });
    expect(submitted.status).toBe("Submitted");

    // Consultant attempts to self-approve -> MUST FAIL!
    await expect(consultantCaller.expenses.approve({ id: expense.id })).rejects.toThrow();

    // Supervisor approves expense -> SUCCEEDS!
    const approved = await supervisorCaller.expenses.approve({ id: expense.id });
    expect(approved.status).toBe("Approved");
    expect(approved.reviewedBy).toBe(supervisorUser.id);

    // Metrics check
    const expMetrics = await adminCaller.expenses.metrics();
    expect(expMetrics.approvedTotal).toBeGreaterThanOrEqual(450.75);
    expect(expMetrics.reimbursableTotal).toBeGreaterThanOrEqual(450.75);
  });

  // 6. AI Practice Copilot
  it("AI Practice Copilot: responds intelligently with context-aware practice data", async () => {
    const replyUtilization = await adminCaller.ai.chat({
      messages: [{ role: "user", content: "What is our current utilization?" }],
    });
    expect(replyUtilization).toContain("Utilization");

    const replyBudgets = await adminCaller.ai.chat({
      messages: [{ role: "user", content: "Are any projects exceeding their budget cap?" }],
    });
    expect(replyBudgets).toContain("Budget");

    const replyApprovals = await adminCaller.ai.chat({
      messages: [{ role: "user", content: "Check timesheet approval queue" }],
    });
    expect(replyApprovals).toContain("Approvals");
  });

  // 7. Consultant Work Options & Scoped Personal Assistant
  it("Consultant Portal Scoping: provides active project options without budget caps and scopes AI assistant", async () => {
    const options = await consultantCaller.timeEntries.workOptions();
    const matchedClient = options.clients.find((c) => c.id === testClient.id);
    const matchedProject = options.projects.find((p) => p.id === testProject.id);

    expect(matchedClient).toBeDefined();
    expect(matchedProject).toBeDefined();
    expect(matchedProject?.budgetCapHours).toBeNull();
    expect(matchedProject?.budgetCapAmount).toBeNull();

    // Financial client/project lists remain forbidden
    await expect(consultantCaller.clients.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(consultantCaller.projects.list()).rejects.toMatchObject({ code: "FORBIDDEN" });

    // AI Assistant scopes to personal summary instead of org budget governance
    const budgetProbe = await consultantCaller.ai.chat({
      messages: [{ role: "user", content: "Are any projects exceeding their budget cap?" }],
    });
    expect(budgetProbe).toContain("Personal Assistant");
    expect(budgetProbe).not.toContain("Core Ledger Modernization");

    const expenseProbe = await consultantCaller.ai.chat({
      messages: [{ role: "user", content: "Check my submitted expenses" }],
    });
    expect(expenseProbe).toContain("My Expense Claims");
  });

  // 8. Live Team Attendance & Presence
  it("Attendance: surfaces open sessions across UTC day rollover and live online presence for admins", async () => {
    const db = await requireMongoDb();
    const orgOid = new ObjectId(TEST_ORG_ID);
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const adminOid = new ObjectId(adminUser.id);
    const consultantOid = new ObjectId(consultantUser.id);

    try {
      await collection<MongoUser>(db, "users").insertMany([
        {
          _id: adminOid,
          openId: adminUser.openId,
          employeeId: `TEST-ADM-${now.getTime()}`,
          name: adminUser.name,
          email: adminUser.email,
          role: "admin",
          status: "active",
          organizationId: orgOid,
          membershipStatus: "active",
          loginMethod: "password",
          consultantId: null,
          createdAt: now,
          updatedAt: now,
          lastSignedIn: now,
        },
        {
          _id: consultantOid,
          openId: consultantUser.openId,
          employeeId: `TEST-CON-${now.getTime()}`,
          name: consultantUser.name,
          email: consultantUser.email,
          role: "consultant",
          status: "active",
          organizationId: orgOid,
          membershipStatus: "active",
          loginMethod: "password",
          consultantId: new ObjectId(testConsultantId),
          createdAt: now,
          updatedAt: now,
          lastSignedIn: now,
        },
      ]);

      const sessionStart = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      await collection<AttendanceDocument>(db, "attendance").insertOne({
        _id: new ObjectId(),
        organizationId: null,
        userId: consultantOid,
        consultantId: new ObjectId(testConsultantId),
        workDate: yesterday,
        signInAt: sessionStart,
        signOutAt: null,
        durationMinutes: 0,
        createdAt: sessionStart,
        updatedAt: sessionStart,
      });

      // Touch consultant presence via authenticated heartbeat endpoint
      await consultantCaller.presence.heartbeat();

      const statuses = await adminCaller.attendance.organizationStatus();
      const consultantRow = statuses.find((row) => row.userId === consultantUser.id);
      expect(consultantRow).toBeDefined();
      expect(consultantRow?.isSignedIn).toBe(true);
      expect(consultantRow?.isOnline).toBe(true);
      expect(consultantRow?.consultantId).toBe(testConsultantId);
      expect(consultantRow?.todayMinutes).toBeGreaterThanOrEqual(119);

      await expect(consultantCaller.attendance.organizationStatus()).rejects.toMatchObject({ code: "FORBIDDEN" });
    } finally {
      await Promise.all([
        collection<MongoUser>(db, "users").deleteMany({ _id: { $in: [adminOid, consultantOid] } }),
        collection<AttendanceDocument>(db, "attendance").deleteMany({ userId: { $in: [adminOid, consultantOid] } }),
        db.collection("userPresence").deleteMany({ userId: { $in: [adminOid, consultantOid] } }),
      ]);
    }
  });
});
