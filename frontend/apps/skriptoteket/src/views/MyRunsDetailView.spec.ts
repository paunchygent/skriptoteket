import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MyRunsDetailView from "./MyRunsDetailView.vue";

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  params: {} as Record<string, unknown>,
}));

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: mocks.params }),
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("../api/client", () => ({
  apiGet: mocks.apiGet,
  apiPost: vi.fn(),
  isApiError: () => false,
}));
vi.mock("../stores/auth", () => ({
  useAuthStore: () => ({ bootstrapped: true, isAuthenticated: true }),
}));

function mountDetail() {
  return mount(MyRunsDetailView, {
    global: {
      stubs: {
        RouterLink: true,
        RunResultPanel: true,
      },
    },
  });
}

describe("MyRunsDetailView load errors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.params = {};
  });

  it("shows a Swedish message when the route lacks the run id", async () => {
    const wrapper = mountDetail();
    await flushPromises();

    const alert = wrapper.get('[data-ui="load-failed"]');
    expect(alert.text()).toContain("Länken saknar körningens id.");
    expect(wrapper.text()).not.toContain("Missing route params");
    wrapper.unmount();
  });

  it("shows a Swedish message when the run fails to load", async () => {
    mocks.params = { runId: "run-9" };
    mocks.apiGet.mockRejectedValueOnce("boom");
    const wrapper = mountDetail();
    await flushPromises();

    const alert = wrapper.get('[data-ui="load-failed"]');
    expect(alert.text()).toContain("Det gick inte att ladda körningen.");
    expect(wrapper.text()).not.toContain("Failed to load run");
    wrapper.unmount();
  });
});

describe("MyRunsDetailView feedback", () => {
  const run = {
    run_id: "run-9",
    tool_id: "tool-1",
    tool_title: "Filverktyg",
    tool_slug: "filverktyg",
    status: "succeeded",
    ui_payload: { outputs: [], next_actions: [] },
    artifacts: [],
  };

  it("names the run load on the shared loading line", () => {
    mocks.params = { runId: "run-9" };
    let resolveRun!: (value: unknown) => void;
    mocks.apiGet.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRun = resolve;
      }),
    );
    const wrapper = mountDetail();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    resolveRun({ run });
    wrapper.unmount();
  });

  it("retries the run load from the shared failure line", async () => {
    mocks.params = { runId: "run-9" };
    mocks.apiGet.mockRejectedValueOnce(new Error("boom"));
    const wrapper = mountDetail();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");

    mocks.apiGet.mockImplementation(async (path: string) => {
      if (path === "/api/v1/runs/run-9") return { run };
      return { files: [] };
    });
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    const runCalls = mocks.apiGet.mock.calls.filter(([path]) => path === "/api/v1/runs/run-9");
    expect(runCalls).toHaveLength(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
