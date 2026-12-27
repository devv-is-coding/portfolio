import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatLocalTime,
  formatLongPeriod,
  formatMonthYear,
  formatPeriod,
  formatWorkPeriod,
} from "@/lib/format";

describe("dates", () => {
  it("formats dates and naive UTC timestamps without shifting the day", () => {
    expect(formatMonthYear("2024-03-01")).toBe("Mar 2024");
    expect(formatDate("2024-03-01")).toBe("March 1, 2024");
    expect(formatDate("2024-03-31T23:30:00")).toBe("March 31, 2024");
    expect(formatDate("2024-03-31T23:30:00Z")).toBe("March 31, 2024");
  });

  it("formats a period, open or closed", () => {
    expect(formatPeriod("2021-03-01", null)).toBe("Mar 2021 – Present");
    expect(formatPeriod("2021-03-01", "2024-01-15")).toBe("Mar 2021 – Jan 2024");
    expect(formatPeriod(null, "2019-06-30")).toBe("Jun 2019");
    expect(formatPeriod("2015-04-01", null, "In progress")).toBe("Apr 2015 – In progress");
  });

  it("formats a project's work period, or nothing without dates", () => {
    expect(formatWorkPeriod("2025-03-01", "2025-06-30")).toBe("Mar 2025 to Jun 2025");
    expect(formatWorkPeriod("2025-03-01", "2025-03-28")).toBe("Mar 2025");
    expect(formatWorkPeriod("2025-03-01", null)).toBe("Mar 2025 to now");
    expect(formatWorkPeriod(null, "2025-06-30")).toBe("Jun 2025");
    expect(formatWorkPeriod(null, null)).toBeNull();
  });

  it("writes the months of a period in full", () => {
    expect(formatLongPeriod("2025-07-01", "2026-01-31")).toBe("July 2025 to January 2026");
    expect(formatLongPeriod("2025-07-01", null)).toBe("July 2025 to now");
    expect(formatLongPeriod(null, null)).toBeNull();
  });

  it("formats a clock in a time zone", () => {
    expect(formatLocalTime(new Date("2026-12-26T02:05:00Z"), "Asia/Manila")).toMatch(/^10:05\sAM$/);
    expect(formatLocalTime(new Date("2026-12-26T05:00:00Z"), "Asia/Manila")).toMatch(/^1:00\sPM$/);
  });
});
