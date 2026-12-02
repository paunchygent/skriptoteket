import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiGet } from "../api/client";
import { UiLoadingLine } from "../components/ui";
import MyToolsView from "./MyToolsView.vue";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  RouterLink: { template: "<a><slot /></a>" },
}));
vi.mock("../api/client", () => ({
  apiGet: vi.fn(),
  isApiError: () => false,
}));
vi.mock("../stores/auth", () => ({
  useAuthStore: () => ({ hasAtLeastRole: () => false }),
}));
vi.mock("../composables/useToast", () => ({
  useToast: () => ({ success: vi.fn(), failure: vi.fn() }),
}));

function mountTools() {
  return mount(MyToolsView, {
    global: { stubs: { CreateDraftToolModal: true } },
  });
}

describe("MyToolsView feedback", () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockReset();
  });

  it("names the load while fetching the tool list", async () => {
    let resolveLoad!: (value: unknown) => void;
    vi.mocked(apiGet).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
    );
    const wrapper = mountTools();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar verktyg");

    resolveLoad({ tools: [] });
    await flushPromises();
    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("retries the load from the shared failure line", async () => {
    vi.mocked(apiGet).mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountTools();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    vi.mocked(apiGet).mockResolvedValueOnce({ tools: [] });
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(apiGet).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("lists tools after a successful load", async () => {
    vi.mocked(apiGet).mockResolvedValueOnce({
      tools: [{ id: "tool-1", title: "Filverktyg", summary: null, is_published: true }],
    });
    const wrapper = mountTools();
    await flushPromises();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(false);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Filverktyg");
    wrapper.unmount();
  });
});
