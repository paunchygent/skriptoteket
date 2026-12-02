import { describe, expect, it, vi } from "vitest";

import { mountWithContext } from "../../test/utils";
import EditorSettingsSchemaPanel from "./EditorSettingsSchemaPanel.vue";

const pendingEditor = {
  template: "<div />",
  async setup() {
    await new Promise(() => {});
  },
};

describe("EditorSettingsSchemaPanel feedback", () => {
  it("renders the editor wait as the shared loading line", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountWithContext(EditorSettingsSchemaPanel, {
        props: {
          settingsSchemaText: "",
          settingsSchemaError: null,
          schemaIssues: [],
          isReadOnly: false,
        },
        global: {
          stubs: {
            CodeMirrorEditor: pendingEditor,
          },
        },
      });

      expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
      await vi.advanceTimersByTimeAsync(300);
      expect(wrapper.find('[data-ui="loading-line"]').text()).toContain("Laddar JSON-redigerare");
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
