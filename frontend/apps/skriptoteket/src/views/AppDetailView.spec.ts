import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiGet, apiPost } from "../api/client";
import { UiLoadingLine } from "../components/ui";
import AppDetailView from "./AppDetailView.vue";

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { appId: "test.fallback" } }),
}));
vi.mock("../api/client", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  isApiError: () => false,
}));
vi.mock("../stores/auth", () => ({
  useAuthStore: () => ({ bootstrapped: true, isAuthenticated: true }),
}));

const run = {
  run_id: "run-1",
  status: "succeeded",
  artifacts: [],
  ui_payload: {
    outputs: [],
    next_actions: [{
      action_id: "confirm",
      label: "Confirm",
      kind: "form",
      fields: [{ name: "documents", kind: "file_ref", label: "Documents", min: 1, max: 1 }],
    }],
  },
};

function mountFallback() {
  return mount(AppDetailView, {
    global: {
      stubs: {
        RouterLink: true,
        ToolRunArtifacts: true,
        VaultPickerModal: {
          name: "VaultPickerModal",
          props: ["isOpen"],
          emits: ["confirm"],
          template: '<button v-if="isOpen" @click="$emit(\'confirm\', [\'vault:selected.pdf\'])">Select fixture file</button>',
        },
      },
    },
  });
}

describe("AppDetailView fallback actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiGet).mockImplementation(async (path) => {
      if (path === "/api/v1/apps/test.fallback") {
        return { app_id: "test.fallback", tool_id: "tool-1", title: "Fallback" };
      }
      if (path === "/api/v1/tools/tool-1/sessions/default") {
        return { session_state: { state_rev: 7, latest_run_id: "run-1" } };
      }
      if (path === "/api/v1/runs/run-1" || path === "/api/v1/runs/run-2") {
        return { run };
      }
      if (path === "/api/v1/tools/tool-1/file-refs?context=default") {
        return {
          tool_id: "tool-1", context: "default",
          files: [{ ref: "session:source.pdf", name: "source.pdf", bytes: 100 }],
        };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.mocked(apiPost).mockResolvedValue({ run_id: "run-2", state_rev: 8 });
  });

  it("sends a vault file selected through the shared action control to start_action", async () => {
    const wrapper = mountFallback();
    await flushPromises();

    const openPicker = wrapper.findAll("button").find((button) => button.text() === "Välj bland Mina filer");
    expect(openPicker).toBeDefined();
    await openPicker!.trigger("click");
    const selectFile = wrapper.findAll("button").find((button) => button.text() === "Select fixture file");
    await selectFile!.trigger("click");
    const confirm = wrapper.findAll("button").find((button) => button.text() === "Confirm");
    expect(confirm?.attributes("disabled")).toBeUndefined();
    await confirm!.trigger("click");
    await flushPromises();

    expect(apiPost).toHaveBeenCalledWith("/api/v1/start_action", {
      tool_id: "tool-1", context: "default", action_id: "confirm", input: {},
      expected_state_rev: 7,
      file_refs_by_field: { documents: ["vault:selected.pdf"] },
    });
    wrapper.unmount();
  });
});

describe("AppDetailView action errors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiGet).mockImplementation(async (path) => {
      if (path === "/api/v1/apps/test.fallback") {
        return { app_id: "test.fallback", tool_id: "tool-1", title: "Fallback" };
      }
      if (path === "/api/v1/tools/tool-1/sessions/default") {
        return { session_state: { state_rev: 7, latest_run_id: null } };
      }
      if (path === "/api/v1/tools/tool-1/file-refs?context=default") {
        return { tool_id: "tool-1", context: "default", files: [] };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.mocked(apiPost).mockRejectedValueOnce(new Error("Nätverksfel"));
  });

  it("renders the start-action failure as a dismissible alert", async () => {
    const wrapper = mountFallback();
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text() === "Starta")!.trigger("click");
    await flushPromises();

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toContain("Nätverksfel");
    expect(alert.attributes("aria-live")).toBe("assertive");

    await alert.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    wrapper.unmount();
  });
});

describe("AppDetailView fallback file refs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiGet).mockImplementation(async (path) => {
      if (path === "/api/v1/apps/test.fallback") {
        return { app_id: "test.fallback", tool_id: "tool-1", title: "Fallback" };
      }
      if (path === "/api/v1/tools/tool-1/sessions/default") {
        return { session_state: { state_rev: 7, latest_run_id: "run-1" } };
      }
      if (path === "/api/v1/runs/run-1" || path === "/api/v1/runs/run-2") {
        return { run };
      }
      if (path === "/api/v1/tools/tool-1/file-refs?context=default") {
        return {
          tool_id: "tool-1", context: "default",
          files: [{ ref: "session:source.pdf", name: "source.pdf", bytes: 100 }],
        };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.mocked(apiPost).mockResolvedValue({ run_id: "run-2", state_rev: 8 });
  });

  it("loads tool-scoped session files and sends the selected reference", async () => {
    const wrapper = mountFallback();
    await flushPromises();

    expect(apiGet).toHaveBeenCalledWith("/api/v1/tools/tool-1/file-refs?context=default");
    expect(wrapper.text()).toContain("source.pdf");
    await wrapper.get('input[type="checkbox"]').setValue(true);
    const confirm = wrapper.findAll("button").find((button) => button.text() === "Confirm");
    await confirm!.trigger("click");
    await flushPromises();

    expect(apiPost).toHaveBeenCalledWith("/api/v1/start_action", expect.objectContaining({
      file_refs_by_field: { documents: ["session:source.pdf"] },
      expected_state_rev: 7,
    }));
    wrapper.unmount();
  });
});

describe("AppDetailView feedback", () => {
  const app = { app_id: "test.fallback", tool_id: "tool-1", title: "Fallback" };
  const session = (latestRunId: string | null) => ({
    session_state: { state_rev: 7, latest_run_id: latestRunId },
  });
  const failedRun = {
    run_id: "run-9",
    status: "failed",
    error_summary: "Verktyget kraschade.",
    artifacts: [],
    ui_payload: { outputs: [], next_actions: [] },
  };

  beforeEach(() => {
    vi.mocked(apiGet).mockReset();
    vi.mocked(apiPost).mockReset();
    vi.mocked(apiGet).mockImplementation(async (path) => {
      if (path === "/api/v1/apps/test.fallback") return app;
      if (path === "/api/v1/tools/tool-1/sessions/default") return session(null);
      if (path === "/api/v1/tools/tool-1/file-refs?context=default") {
        return { tool_id: "tool-1", context: "default", files: [] };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
  });

  it("retries the app load from the shared failure line", async () => {
    vi.mocked(apiGet).mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountFallback();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Starta appen för att se resultat");
    wrapper.unmount();
  });

  it("names the processing wait while a run is active", async () => {
    vi.mocked(apiGet).mockImplementation(async (path) => {
      if (path === "/api/v1/apps/test.fallback") return app;
      if (path === "/api/v1/tools/tool-1/sessions/default") return session("run-9");
      if (path === "/api/v1/runs/run-9") {
        return { run: { ...failedRun, status: "running", error_summary: null } };
      }
      if (path === "/api/v1/tools/tool-1/file-refs?context=default") {
        return { tool_id: "tool-1", context: "default", files: [] };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    const wrapper = mountFallback();
    await flushPromises();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Kör verktyget");
    wrapper.unmount();
  });

  it("dismisses the failed run summary without losing the result", async () => {
    vi.mocked(apiGet).mockImplementation(async (path) => {
      if (path === "/api/v1/apps/test.fallback") return app;
      if (path === "/api/v1/tools/tool-1/sessions/default") return session("run-9");
      if (path === "/api/v1/runs/run-9") return { run: failedRun };
      if (path === "/api/v1/tools/tool-1/file-refs?context=default") {
        return { tool_id: "tool-1", context: "default", files: [] };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    const wrapper = mountFallback();
    await flushPromises();

    expect(wrapper.text()).toContain("Ett fel uppstod");
    expect(wrapper.text()).toContain("Verktyget kraschade.");

    const summary = wrapper
      .findAll('[data-ui="system-message"]')
      .find((node) => node.text().includes("Ett fel uppstod"))!;
    await summary.get('button[aria-label="Stäng"]').trigger("click");

    expect(
      wrapper
        .findAll('[data-ui="system-message"]')
        .some((node) => node.text().includes("Ett fel uppstod")),
    ).toBe(false);
    wrapper.unmount();
  });
});
