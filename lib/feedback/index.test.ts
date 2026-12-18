import { describe, expect, it } from "vitest";
import { isTestMessage, shouldAskForFeedback } from ".";

const now = new Date("2026-12-14T12:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

describe("shouldAskForFeedback", () => {
  it("waits a week, then asks", () => {
    expect(shouldAskForFeedback({ householdCreatedAt: ago(3), dismissedAt: null, lastFeedbackAt: null, now })).toBe(false);
    expect(shouldAskForFeedback({ householdCreatedAt: ago(8), dismissedAt: null, lastFeedbackAt: null, now })).toBe(true);
  });
  it("respects Not now and recent feedback", () => {
    expect(shouldAskForFeedback({ householdCreatedAt: ago(90), dismissedAt: ago(10), lastFeedbackAt: null, now })).toBe(false);
    expect(shouldAskForFeedback({ householdCreatedAt: ago(90), dismissedAt: ago(61), lastFeedbackAt: null, now })).toBe(true);
    expect(shouldAskForFeedback({ householdCreatedAt: ago(200), dismissedAt: null, lastFeedbackAt: ago(30), now })).toBe(false);
  });
});

describe("isTestMessage", () => {
  it("flags only the end-to-end tests' example.test accounts", () => {
    expect(isTestMessage("rev-558d4355@example.test")).toBe(true);
    expect(isTestMessage("Rev@Example.TEST ")).toBe(true);
    expect(isTestMessage("parent@gmail.com")).toBe(false);
    expect(isTestMessage("example.test@gmail.com")).toBe(false);
    expect(isTestMessage(null)).toBe(false);
  });
});
