/**
 * Exam workspace header suggest-all busy state (TASK-SKRIPT-REP-0078, phase B).
 *
 * Expected behavior:
 *   While facit suggestions run, the icon-only suggest-all command is the
 *   shared busy button: it carries aria-busy, names the running work in its
 *   accessible label, stays disabled, and emits nothing. Idle, it keeps its
 *   idle label and emits suggestAll.
 */

import { describe, expect, it } from "vitest";

import { mountHeader } from "./ExamWorkspaceHeader.specSupport";

describe("ExamWorkspaceHeader suggest-all busy state", () => {
  it("marks the suggest-all button busy while suggestions run", async () => {
    const wrapper = mountHeader({ suggestBusy: true });

    const button = wrapper.get('[data-test="exam-workspace-suggest-all"]');
    expect(button.attributes("aria-busy")).toBe("true");
    expect(button.attributes("aria-label")).toBe("Facitförslagen tas fram …");
    expect(button.attributes("title")).toBe("Facitförslagen tas fram …");
    expect(button.attributes("disabled")).toBeDefined();

    await button.trigger("click");
    expect(wrapper.emitted("suggestAll")).toBeUndefined();
    wrapper.unmount();
  });

  it("keeps the idle suggest-all button without aria-busy", async () => {
    const wrapper = mountHeader({ suggestBusy: false });

    const button = wrapper.get('[data-test="exam-workspace-suggest-all"]');
    expect(button.attributes("aria-busy")).toBeUndefined();
    expect(button.attributes("aria-label")).toBe("Föreslå facit för frågor som saknar facit");

    await button.trigger("click");
    expect(wrapper.emitted("suggestAll")).toHaveLength(1);
    wrapper.unmount();
  });
});
