import { describe, expect, it } from "vitest";
import {
  sumAttendanceMinutesInRange,
  summarizeAttendanceBillableHours,
  summarizeAttendanceBillableHoursByUser,
} from "./calculations";

describe("attendance billable hours", () => {
  it("sums completed and live sign-in sessions by work date", () => {
    const summary = summarizeAttendanceBillableHours(
      [
        {
          workDate: "2026-12-01",
          signInAt: new Date("2026-12-01T08:00:00Z"),
          signOutAt: new Date("2026-12-01T09:15:00Z"),
          durationMinutes: 75,
        },
        {
          workDate: "2026-12-02",
          signInAt: new Date("2026-12-02T09:15:00Z"),
          signOutAt: null,
          durationMinutes: 0,
        },
      ],
      new Date("2026-12-02T10:00:00Z")
    );

    expect(summary).toEqual({
      totalBillableMinutes: 120,
      dailyBillableMinutes: [
        { workDate: "2026-12-01", minutes: 75 },
        { workDate: "2026-12-02", minutes: 45 },
      ],
    });
  });

  it("does not count a live session before its sign-in time", () => {
    expect(
      summarizeAttendanceBillableHours(
        [
          {
            workDate: "2026-12-02",
            signInAt: new Date("2026-12-02T10:01:00Z"),
            signOutAt: null,
            durationMinutes: 0,
          },
        ],
        new Date("2026-12-02T10:00:00Z")
      ).totalBillableMinutes
    ).toBe(0);
  });

  it("groups billable minutes by consultant user and includes consultants without sessions", () => {
    const result = summarizeAttendanceBillableHoursByUser(
      [
        { userId: "user-1", consultantId: "consultant-1" },
        { userId: "user-2", consultantId: "consultant-2" },
      ],
      [
        {
          userId: "user-1",
          workDate: "2026-12-01",
          signInAt: new Date("2026-12-01T08:00:00Z"),
          signOutAt: new Date("2026-12-01T09:00:00Z"),
          durationMinutes: 60,
        },
      ]
    );

    expect(result).toEqual([
      {
        consultantId: "consultant-1",
        totalBillableMinutes: 60,
        dailyBillableMinutes: [{ workDate: "2026-12-01", minutes: 60 }],
      },
      {
        consultantId: "consultant-2",
        totalBillableMinutes: 0,
        dailyBillableMinutes: [],
      },
    ]);
  });

  it("counts only minutes that overlap today for sessions crossing midnight", () => {
    const now = new Date("2026-12-02T03:30:00Z");
    const todayStart = new Date("2026-12-02T00:00:00Z");
    const tomorrowStart = new Date("2026-12-03T00:00:00Z");
    expect(
      sumAttendanceMinutesInRange(
        [
          {
            workDate: "2026-12-01",
            signInAt: new Date("2026-12-01T23:30:00Z"),
            signOutAt: new Date("2026-12-02T00:45:00Z"),
            durationMinutes: 75,
          },
          {
            workDate: "2026-12-01",
            signInAt: new Date("2026-12-01T20:00:00Z"),
            signOutAt: null,
            durationMinutes: 0,
          },
        ],
        todayStart,
        tomorrowStart,
        now
      )
    ).toBe(255);
  });
});
