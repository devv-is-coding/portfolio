import { describe, expect, it } from "vitest";
import { judge, nextLevel } from "@/lib/motion-watch";

describe("judge", () => {
  const frames = (count: number, ms: number) => Array.from({ length: count }, () => ms);

  it("waits for enough frames", () => {
    expect(judge(frames(59, 100))).toBeNull();
    expect(judge(frames(60, 16.7))).toBe("smooth");
  });

  it("calls 60, 120 and changing pictures a second smooth", () => {
    expect(judge(frames(120, 8.3))).toBe("smooth");
    expect(judge([...frames(40, 8.3), ...frames(40, 16.7)])).toBe("smooth");
  });

  it("forgives a few long frames, not one in ten", () => {
    expect(judge([...frames(94, 16.7), ...frames(6, 50)])).toBe("smooth");
    expect(judge([...frames(88, 16.7), ...frames(12, 50)])).toBe("slow");
  });

  it("calls 30 pictures a second slow", () => {
    expect(judge(frames(60, 33.3))).toBe("slow");
  });
});

describe("nextLevel", () => {
  const phone = { isTouch: true, isKept: false, smoothRuns: 0 };

  it("goes down one level at a time when it is slow", () => {
    expect(nextLevel("high", "slow", phone)).toBe("medium");
    expect(nextLevel("medium", "slow", phone)).toBe("low");
    expect(nextLevel("low", "slow", phone)).toBe("low");
  });

  it("goes up on a phone that was smooth twice", () => {
    expect(nextLevel("medium", "smooth", { ...phone, smoothRuns: 1 })).toBe("medium");
    expect(nextLevel("medium", "smooth", { ...phone, smoothRuns: 2 })).toBe("high");
  });

  it("never goes up from low, on a computer, or after a step down", () => {
    expect(nextLevel("low", "smooth", { ...phone, smoothRuns: 2 })).toBe("low");
    expect(nextLevel("medium", "smooth", { isTouch: false, isKept: false, smoothRuns: 2 })).toBe("medium");
    expect(nextLevel("medium", "smooth", { ...phone, isKept: true, smoothRuns: 2 })).toBe("medium");
  });
});
