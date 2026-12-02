/**
 * Exam workspace import status mapping (TASK-SKRIPT-REP-0078 phase B).
 *
 * Expected behavior:
 *   The status block maps the conversion state to the shared feedback
 *   components. A settled import failure shows its whole guidance message
 *   in a failure SystemMessage with no retry; closing it hides it until a
 *   new failure arrives. A running
 *   conversion shows the progress panel titled "Provet konverteras" with the
 *   four phase steps and the current phase marked. While the count is known
 *   the panel bars the received questions with their caption and the elapsed
 *   m:ss. The upload wait is the loading line. A failed status poll while
 *   converting is the load-failure line whose retry reports back.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

import ExamWorkspaceConversionStatus from "./ExamWorkspaceConversionStatus.vue";

const STATUS = '[data-test="exam-workspace-conversion-status"]';
const FAILURE =
  "Det gick inte att läsa in texten i PDF-filen. Spara provet som Word-fil eller som en PDF med textlager och välj filen igen.";

function mountStatus(
  state: Partial<{
    message: string;
    elapsed: string | null;
    error: string | null;
    progress: { received: number; total: number } | null;
    isConverting: boolean;
    isImporting: boolean;
    phase: "reading" | "finding" | "sorting" | "converting" | null;
  }> = {},
) {
  return mount(ExamWorkspaceConversionStatus, {
    props: {
      message: "Hittar frågorna",
      elapsed: null,
      error: null,
      progress: null,
      isConverting: false,
      isImporting: false,
      phase: null,
      ...state,
    },
  });
}

describe("ExamWorkspaceConversionStatus failure message", () => {
  it("shows a settled import failure's whole message with no retry, and closes it until a new failure", async () => {
    const wrapper = mountStatus({ message: FAILURE });
    const status = wrapper.get(STATUS);

    expect(status.text()).toContain(FAILURE);
    expect(status.attributes("data-ui")).toBe("system-message");
    expect(status.attributes("role")).toBe("alert");
    expect(status.find('[data-ui="load-failed-retry"]').exists()).toBe(false);

    await status.get('[data-ui="system-message-dismiss"]').trigger("click");
    expect(wrapper.find(STATUS).exists()).toBe(false);

    await wrapper.setProps({ message: "Provfilen kunde inte läsas." });
    expect(wrapper.get(STATUS).text()).toContain("Provfilen kunde inte läsas.");
    wrapper.unmount();
  });
});

describe("ExamWorkspaceConversionStatus progress panel", () => {
  it("names the four phases with the current one marked", () => {
    const wrapper = mountStatus({ isConverting: true, phase: "finding", message: "Hittar frågorna" });
    const panel = wrapper.get(`${STATUS}[data-ui="progress-panel"]`);

    expect(panel.text()).toContain("Provet konverteras");
    const steps = panel.findAll("li");
    expect(steps.map((step) => step.text())).toEqual([
      "1Läser filen",
      "2Hittar frågorna",
      "3Sorterar frågorna efter typ",
      "4Konverterar frågorna",
    ]);
    expect(steps[1].attributes("aria-current")).toBe("step");
    expect(steps[0].classes()).toContain("done");
    wrapper.unmount();
  });

  it("bars the received questions with their caption and the elapsed time", () => {
    const wrapper = mountStatus({
      isConverting: true,
      phase: "converting",
      message: "AI-svar mottagna för 12 av 120 frågor.",
      elapsed: "1:52",
      progress: { received: 12, total: 120 },
    });
    const panel = wrapper.get(`${STATUS}[data-ui="progress-panel"]`);

    expect(panel.text()).toContain("AI-svar mottagna för 12 av 120 frågor.");
    const bar = panel.get('[data-ui="progress-bar"]');
    expect(bar.attributes("aria-label")).toBe("AI-svar mottagna");
    expect(bar.attributes("aria-valuenow")).toBe("12");
    expect(bar.attributes("aria-valuemax")).toBe("120");
    expect(panel.text()).toContain("1:52");
    wrapper.unmount();
  });

  it("shows the upload wait as the loading line", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountStatus({ isImporting: true, message: "Laddar upp filen" });
      expect(wrapper.get(STATUS).attributes("data-ui")).toBe("loading-line");
      vi.advanceTimersByTime(300);
      await wrapper.vm.$nextTick();
      expect(wrapper.get(STATUS).text()).toContain("Laddar upp filen");
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows a failed status poll as the load-failure line whose retry reports back", async () => {
    const wrapper = mountStatus({
      isConverting: true,
      phase: "converting",
      message: "AI-svar mottagna för 1 av 4 frågor.",
      progress: { received: 1, total: 4 },
      error: "Det gick inte att hämta konverteringen eller öppna provet. Försöker igen …",
    });
    const status = wrapper.get(`${STATUS}[data-ui="load-failed"]`);

    expect(status.text()).toContain("Det gick inte att hämta konverteringen");
    await status.get('[data-ui="load-failed-retry"]').trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
    wrapper.unmount();
  });
});
