import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import type { components } from "../../api/openapi";
import { mountWithContext } from "../../test/utils";
import SandboxRunnerActions from "./SandboxRunnerActions.vue";

type EditorRunDetails = components["schemas"]["EditorRunDetails"];

function makeRun(errorSummary: string | null, status: EditorRunDetails["status"] = "failed"): EditorRunDetails {
  return {
    run_id: "abc12345",
    status,
    error_summary: errorSummary,
    stdout: null,
    stderr: null,
    stdout_bytes: null,
    stderr_bytes: null,
    stdout_max_bytes: null,
    stderr_max_bytes: null,
    stdout_truncated: null,
    stderr_truncated: null,
    snapshot_id: null,
    version_id: null,
    started_at: "2026-01-01T00:00:00Z",
    finished_at: "2026-01-01T00:00:01Z",
  } as unknown as EditorRunDetails;
}

describe("SandboxRunnerActions", () => {
  it("renders the run error summary and dismisses it locally", async () => {
    const wrapper = mountWithContext(SandboxRunnerActions, {
      props: {
        runResult: makeRun("Något gick fel i skriptet."),
        completedSteps: [],
        selectedStepIndex: null,
        isRunning: false,
        versionId: "v1",
        canSubmitActions: false,
        actionErrorMessage: null,
      },
    });

    let messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].attributes("role")).toBe("alert");
    expect(messages[0].text()).toContain("Ett fel uppstod");
    expect(messages[0].text()).toContain("Något gick fel i skriptet.");
    await messages[0].get('button[aria-label="Stäng"]').trigger("click");
    await nextTick();

    expect(wrapper.findAll('[data-ui="system-message"]')).toHaveLength(0);
    await wrapper.setProps({ runResult: makeRun("Ett annat fel uppstod.") });
    await nextTick();
    messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Ett annat fel uppstod.");
    wrapper.unmount();
  });
});

describe("SandboxRunnerActions running feedback", () => {
  it.each([
    ["queued", "Väntar på att köra skriptet"],
    ["running", "Kör skriptet"],
  ] as const)("renders the shared loading line while %s", async (status, label) => {
    vi.useFakeTimers();
    try {
      const wrapper = mountWithContext(SandboxRunnerActions, {
        props: {
          runResult: makeRun(null, status),
          completedSteps: [],
          selectedStepIndex: null,
          isRunning: true,
          versionId: "v1",
          canSubmitActions: false,
          actionErrorMessage: null,
        },
      });

      expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
      await vi.advanceTimersByTimeAsync(300);
      expect(wrapper.find('[data-ui="loading-line"]').text()).toContain(label);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
