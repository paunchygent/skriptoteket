import { describe, expect, it, vi } from "vitest";

import { mountWithContext } from "../../test/utils";
import ScriptEditorPageShell from "./ScriptEditorPageShell.vue";

const pageState = vi.hoisted(() => ({
  errorMessage: null as string | null,
  renderError: null as string | null,
  draftLockError: null as string | null,
  isLoading: true,
  loadEditor: vi.fn(),
  editor: null as unknown,
}));

vi.mock("../../composables/editor/useScriptEditorPageState", () => ({
  useScriptEditorPageState: () => ({
    errorMessage: pageState.errorMessage,
    renderError: pageState.renderError,
    draftLockError: pageState.draftLockError,
    isLoading: pageState.isLoading,
    loadEditor: pageState.loadEditor,
    editor: pageState.editor,
  }),
}));

function resetState() {
  pageState.errorMessage = null;
  pageState.renderError = null;
  pageState.draftLockError = null;
  pageState.isLoading = true;
  pageState.editor = null;
  pageState.loadEditor.mockReset();
}

describe("ScriptEditorPageShell feedback", () => {
  it("renders the shared loading line while the editor loads", () => {
    resetState();
    pageState.isLoading = true;

    const wrapper = mountWithContext(ScriptEditorPageShell, {
      global: {
        stubs: {
          ScriptEditorAiPanel: { template: "<div />" },
          WorkflowActionModal: { template: "<div />" },
          DraftLockBanner: { template: "<div />" },
          WorkingCopyRestorePrompt: { template: "<div />" },
        },
      },
    });

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("renders the load failure with the error message and retries the load", async () => {
    resetState();
    pageState.isLoading = false;
    pageState.editor = null;
    pageState.errorMessage = "Något gick fel.";

    const wrapper = mountWithContext(ScriptEditorPageShell, {
      global: {
        stubs: {
          ScriptEditorAiPanel: { template: "<div />" },
          WorkflowActionModal: { template: "<div />" },
          DraftLockBanner: { template: "<div />" },
          WorkingCopyRestorePrompt: { template: "<div />" },
        },
      },
    });

    const failed = wrapper.find('[data-ui="load-failed"]');
    expect(failed.exists()).toBe(true);
    expect(failed.text()).toContain("Något gick fel.");

    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    expect(pageState.loadEditor).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it("falls back to the default message when the error has no detail", () => {
    resetState();
    pageState.isLoading = false;
    pageState.editor = null;
    pageState.errorMessage = null;

    const wrapper = mountWithContext(ScriptEditorPageShell, {
      global: {
        stubs: {
          ScriptEditorAiPanel: { template: "<div />" },
          WorkflowActionModal: { template: "<div />" },
          DraftLockBanner: { template: "<div />" },
          WorkingCopyRestorePrompt: { template: "<div />" },
        },
      },
    });

    expect(wrapper.find('[data-ui="load-failed"]').text()).toContain(
      "Det gick inte att ladda editorn.",
    );
    wrapper.unmount();
  });
});

describe("ScriptEditorPageShell content", () => {
  it("leaves the loading and failure slots empty once the editor exists", () => {
    resetState();
    pageState.isLoading = false;
    pageState.editor = { tool: { id: "tool-1" } };

    const wrapper = mountWithContext(ScriptEditorPageShell, {
      global: {
        stubs: {
          ScriptEditorAiPanel: { template: "<div />" },
          WorkflowActionModal: { template: "<div />" },
          DraftLockBanner: { template: "<div />" },
          WorkingCopyRestorePrompt: { template: "<div />" },
        },
      },
    });

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(false);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
