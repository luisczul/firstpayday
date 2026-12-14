import { describe, expect, it } from "vitest";
import { buildIdleEmail, buildIdlePush, idleStageDue, kidList, localHour } from "./idle";

const DAY = 86_400_000;
const now = new Date("2026-12-14T22:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * DAY);

describe("idleStageDue", () => {
  it("sends nothing in the first week", () => {
    expect(idleStageDue({ lastActivity: ago(6.9), storedStage: 0, storedAnchor: null, now })).toBeNull();
  });
  it("sends the 1-week reminder once", () => {
    expect(idleStageDue({ lastActivity: ago(7), storedStage: 0, storedAnchor: null, now })).toBe(1);
    expect(idleStageDue({ lastActivity: ago(8), storedStage: 1, storedAnchor: ago(8), now })).toBeNull();
  });
  it("sends the 2-week reminder once, then stops", () => {
    expect(idleStageDue({ lastActivity: ago(14), storedStage: 1, storedAnchor: ago(14), now })).toBe(2);
    expect(idleStageDue({ lastActivity: ago(15), storedStage: 2, storedAnchor: ago(15), now })).toBeNull();
    expect(idleStageDue({ lastActivity: ago(30), storedStage: 0, storedAnchor: null, now })).toBeNull();
  });
  it("skips straight to the 2-week one when the first was missed", () => {
    expect(idleStageDue({ lastActivity: ago(16), storedStage: 0, storedAnchor: null, now })).toBe(2);
  });
  it("starts over once the kids do a chore again", () => {
    expect(idleStageDue({ lastActivity: ago(7), storedStage: 2, storedAnchor: ago(40), now })).toBe(1);
  });
});

describe("kidList", () => {
  it("joins names in each language", () => {
    expect(kidList(["Liam"], "en")).toBe("Liam");
    expect(kidList(["Liam", "Emma"], "fr")).toBe("Liam et Emma");
    expect(kidList(["Liam", "Emma", "Noah"], "es")).toBe("Liam, Emma y Noah");
    expect(kidList(["a", "b", "c", "d"], "pt")).toBe("as crianças");
  });
});

describe("localHour", () => {
  it("reads the family's own clock", () => {
    expect(localHour(now, "America/Toronto")).toBe(17);
    expect(localHour(now, "Not/AZone")).toBe(22);
  });
});

describe("idle email and push", () => {
  it("speaks the parent's language and escapes names", () => {
    const e = buildIdleEmail({ stage: 1, locale: "en", kidNames: ["<Liam>"], neverStarted: false, appUrl: "https://firstpayday.app" });
    expect(e.subject).toBe("It's been a week since <Liam> did a chore");
    expect(e.title).toContain("&lt;Liam&gt;");
    expect(e.bodyHtml).not.toContain("<Liam>");
    expect(e.bodyHtml).toContain("https://firstpayday.app/admin/support?kind=feedback");
    expect(buildIdleEmail({ stage: 2, locale: "fr", kidNames: ["Léa"], neverStarted: true, appUrl: "x" }).subject).toBe(
      "Toujours aucune tâche pour Léa : on repart à neuf?",
    );
    expect(buildIdlePush({ stage: 1, locale: "es", kidNames: ["Ana", "Leo"] }).body).toContain("Ana y Leo");
  });
});
