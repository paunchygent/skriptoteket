import { describe, expect, it, vi } from "vitest";

import { mountWithContext } from "../../test/utils";
import EditorSandboxPanel from "./EditorSandboxPanel.vue";

const pendingRunner = {
  template: "<div />",
  async setup() {
    await new Promise(() => {});
  },
};

describe("EditorSandboxPanel feedback", () => {
  it("renders the test-run wait as the shared loading line", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountWithContext(EditorSandboxPanel, {
        props: {
          toolId: "tool-1",
          selectedVersion: { id: "ver-1" } as never,
          entrypointOptions: ["run_tool"],
          entrypoint: "run_tool",
          isReadOnly: false,
          sourceCode: "print('hi')\n",
          bundleFiles: {},
          usageInstructions: "",
          settingsSchema: null,
          settingsSchemaError: null,
          inputSchema: [],
          inputSchemaError: null,
          hasBlockingSchemaIssues: false,
          schemaValidationError: null,
          validateSchemasNow: async () => true,
        },
        global: {
          stubs: {
            SandboxRunner: pendingRunner,
          },
        },
      });

      expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
      await vi.advanceTimersByTimeAsync(300);
      expect(wrapper.find('[data-ui="loading-line"]').text()).toContain("Laddar testkörning");
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
