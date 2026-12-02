import { describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { mountWithContext } from "../../test/utils";
import EditorEditOpsPanel from "./EditorEditOpsPanel.vue";

function makeState(overrides: Record<string, unknown> = {}) {
  return {
    proposal: {
      message: "Förslag",
      assistantMessage: "AI-förslaget är redo att granskas.",
      ops: [],
      activeFile: "main.py",
      selection: null,
      cursor: null,
      correlationId: null,
      createdAt: "2026-01-01T00:00:00Z",
    },
    diffItems: [],
    previewMeta: null,
    previewErrorDetails: null,
    previewError: null,
    applyError: null,
    undoError: null,
    canApply: true,
    applyDisabledReason: null,
    canUndo: false,
    undoDisabledReason: null,
    canRedo: false,
    redoDisabledReason: null,
    aiStatus: null,
    aiAppliedAt: null,
    isApplying: false,
    requiresConfirmation: false,
    confirmationAccepted: false,
    ...overrides,
  };
}

describe("EditorEditOpsPanel", () => {
  it("renders the preview error with details and dismisses it locally", async () => {
    const wrapper = mountWithContext(EditorEditOpsPanel, {
      props: {
        state: makeState({
          previewError: "Förhandsvisningen misslyckades.",
          previewErrorDetails: {
            hunk_header: "@@ -1 +1 @@",
            expected_snippet: "förväntad",
            base_snippet: "bas",
          },
        }),
      },
    });

    let messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].attributes("role")).toBe("alert");
    expect(messages[0].text()).toContain("Förhandsvisningen misslyckades.");
    expect(messages[0].text()).toContain("Visa detaljer");
    expect(messages[0].text()).toContain("förväntad");
    await messages[0].get('button[aria-label="Stäng"]').trigger("click");
    await nextTick();

    expect(wrapper.findAll('[data-ui="system-message"]')).toHaveLength(0);
    await wrapper.setProps({
      state: makeState({ previewError: "Förhandsvisningen misslyckades igen." }),
    });
    await nextTick();
    messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Förhandsvisningen misslyckades igen.");
    wrapper.unmount();
  });

  it("renders the apply error and dismisses it locally", async () => {
    const wrapper = mountWithContext(EditorEditOpsPanel, {
      props: { state: makeState({ applyError: "Tillämpningen misslyckades." }) },
    });

    const messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].attributes("role")).toBe("alert");
    expect(messages[0].text()).toContain("Tillämpningen misslyckades.");
    await messages[0].get('button[aria-label="Stäng"]').trigger("click");
    await nextTick();

    expect(wrapper.findAll('[data-ui="system-message"]')).toHaveLength(0);
    wrapper.unmount();
  });
});
