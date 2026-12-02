import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import type { components } from "../api/openapi";
import { UiLoadingLine } from "../components/ui";
import ToolRunView from "./ToolRunView.vue";

type Metadata = components["schemas"]["ToolMetadataResponse"];
const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiFetch: vi.fn() }));
vi.mock("../api/client", () => ({ ...api, isApiError: () => false }));
vi.mock("../stores/auth", () => ({
  useAuthStore: () => ({ bootstrapped: true, isAuthenticated: false }),
}));
vi.mock("vue-router", () => ({ useRoute: () => ({ params: { slug: "filverktyg" } }) }));
vi.mock("../composables/tools/useToolSettings", () => ({
  useToolSettings: () => ({
    settingsSchema: ref([]), values: ref({}), hasSchema: ref(false),
    isLoading: ref(false), isSaving: ref(false), errorMessage: ref(null), saveSettings: vi.fn(),
  }),
}));

const wrappers: Array<ReturnType<typeof mount>> = [];
beforeEach(() => {
  api.apiGet.mockReset();
  api.apiFetch.mockReset();
});
afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount());
  wrappers.length = 0;
});

const metadata: Metadata = {
  id: "tool-1",
  slug: "filverktyg",
  title: "Filverktyg",
  summary: null,
  input_schema: [],
  upload_constraints: { max_file_bytes: 10000, max_files: 3, max_total_bytes: 30000 },
  usage_instructions: null,
  usage_instructions_seen: true,
};

function mountRunner() {
  const wrapper = mount(ToolRunView, {
    global: { stubs: { RouterLink: true, VaultPickerModal: true, ToolRunArtifacts: true } },
  });
  wrappers.push(wrapper);
  return wrapper;
}

describe("ToolRunView feedback", () => {
  it("names the tool load while fetching metadata", () => {
    let resolveMetadata!: (value: unknown) => void;
    api.apiGet.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveMetadata = resolve;
      }),
    );
    const wrapper = mountRunner();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar verktyget");
    resolveMetadata(metadata);
  });

  it("retries the tool load from the shared failure line", async () => {
    api.apiGet.mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountRunner();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    api.apiGet.mockResolvedValueOnce(metadata);
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(api.apiGet).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.findAll("button").find((button) => button.text() === "Kör")).toBeDefined();
  });

  it("names the processing wait while a run submits", async () => {
    api.apiGet.mockResolvedValueOnce(metadata);
    let rejectRun!: (reason: Error) => void;
    api.apiFetch.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectRun = reject;
        }),
    );
    const wrapper = mountRunner();
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text() === "Kör")!.trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Kör verktyget");

    rejectRun(new Error("Körningen kunde inte starta."));
    await flushPromises();
  });

  it("dismisses the failed run summary without losing the result", async () => {
    api.apiGet.mockImplementation(async (path: string) => {
      if (path === "/api/v1/tools/filverktyg") return metadata;
      if (path === "/api/v1/runs/run-1") {
        return {
          run: {
            run_id: "run-1",
            tool_id: "tool-1",
            tool_title: "Filverktyg",
            status: "failed",
            error_summary: "Verktyget kraschade.",
            ui_payload: { outputs: [], next_actions: [] },
            artifacts: [],
          },
        };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    api.apiFetch.mockResolvedValueOnce({ run_id: "run-1" });
    const wrapper = mountRunner();
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text() === "Kör")!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Ett fel uppstod");
    expect(wrapper.text()).toContain("Verktyget kraschade.");

    const summary = wrapper
      .findAll('[data-ui="system-message"]')
      .find((node) => node.text().includes("Ett fel uppstod"))!;
    await summary.get('button[aria-label="Stäng"]').trigger("click");

    expect(
      wrapper.findAll('[data-ui="system-message"]').some((node) => node.text().includes("Ett fel uppstod")),
    ).toBe(false);
  });
});
