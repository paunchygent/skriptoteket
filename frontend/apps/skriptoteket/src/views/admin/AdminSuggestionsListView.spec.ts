import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiGet } from "../../api/client";
import { UiLoadingLine } from "../../components/ui";
import AdminSuggestionsListView from "./AdminSuggestionsListView.vue";

vi.mock("vue-router", () => ({
  RouterLink: { template: "<a><slot /></a>" },
}));
vi.mock("../../api/client", () => ({
  apiGet: vi.fn(),
  isApiError: () => false,
}));

function mountList() {
  return mount(AdminSuggestionsListView, {
    global: { stubs: { ToolListRow: true } },
  });
}

describe("AdminSuggestionsListView feedback", () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockReset();
  });

  it("names the load while fetching suggestions", async () => {
    let resolveLoad!: (value: unknown) => void;
    vi.mocked(apiGet).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
    );
    const wrapper = mountList();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar förslag");

    resolveLoad({ suggestions: [] });
    await flushPromises();
    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("retries the load from the shared failure line", async () => {
    vi.mocked(apiGet).mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountList();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    vi.mocked(apiGet).mockResolvedValueOnce({ suggestions: [] });
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(apiGet).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Inga förslag väntar på granskning.");
    wrapper.unmount();
  });
});
