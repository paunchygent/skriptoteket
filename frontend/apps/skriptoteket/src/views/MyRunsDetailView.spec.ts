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

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toBe("Länken saknar körningens id.");
    expect(wrapper.text()).not.toContain("Missing route params");
    wrapper.unmount();
  });

  it("shows a Swedish message when the run fails to load", async () => {
    mocks.params = { runId: "run-9" };
    mocks.apiGet.mockRejectedValueOnce("boom");
    const wrapper = mountDetail();
    await flushPromises();

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toBe("Det gick inte att ladda körningen.");
    expect(wrapper.text()).not.toContain("Failed to load run");
    wrapper.unmount();
  });
});
