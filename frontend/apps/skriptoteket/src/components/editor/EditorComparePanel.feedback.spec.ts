import { nextTick } from "vue";
import { describe, expect, it, vi } from "vitest";

import { mountWithContext } from "../../test/utils";
import EditorComparePanel from "./EditorComparePanel.vue";

const clientMocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  isApiError: vi.fn(() => false),
}));

vi.mock("../../api/client", () => ({
  apiGet: clientMocks.apiGet,
  isApiError: clientMocks.isApiError,
}));

const baseProps = {
  versions: [],
  baseVersion: null,
  baseFiles: {
    "tool.py": "print('base')\n",
    "entrypoint.txt": "main.py",
    "settings_schema.json": "{}",
    "input_schema.json": "{}",
    "usage_instructions.md": "",
  },
  baseBundleFiles: {},
  activeFileId: null,
  baseIsDirty: false,
  canCompareWorkingCopy: false,
} as const;

async function flushAsyncWork(): Promise<void> {
  for (let index = 0; index < 4; index += 1) {
    await Promise.resolve();
    await nextTick();
  }
}

describe("EditorComparePanel feedback", () => {
  it("renders the shared loading line while the diff version loads", async () => {
    clientMocks.apiGet.mockReturnValueOnce(new Promise(() => {}));

    const wrapper = mountWithContext(EditorComparePanel, {
      props: {
        ...baseProps,
        compareTarget: { kind: "version", versionId: "ver-1" },
      },
    });

    await nextTick();
    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    wrapper.unmount();
    clientMocks.apiGet.mockReset();
  });

  it("renders the load failure and retries the load", async () => {
    clientMocks.apiGet.mockRejectedValueOnce(new Error("Boom"));
    clientMocks.apiGet.mockResolvedValueOnce({
      source_code: "print('retry')\n",
      entrypoint: "run_tool",
      bundle_files: {},
    });

    const wrapper = mountWithContext(EditorComparePanel, {
      props: {
        ...baseProps,
        compareTarget: { kind: "version", versionId: "ver-2" },
      },
    });

    await flushAsyncWork();

    const failed = wrapper.find('[data-ui="load-failed"]');
    expect(failed.exists()).toBe(true);
    expect(failed.text()).toContain("Boom");

    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushAsyncWork();

    expect(clientMocks.apiGet).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    wrapper.unmount();
    clientMocks.apiGet.mockReset();
  });
});
