import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiGet } from "../api/client";
import { UiLoadingLine } from "../components/ui";
import BrowseToolsView from "./BrowseToolsView.vue";

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { profession: "larare", category: "planering" } }),
  RouterLink: { template: "<a><slot /></a>" },
}));
vi.mock("../api/client", () => ({
  apiGet: vi.fn(),
  isApiError: () => false,
}));

function mountTools() {
  return mount(BrowseToolsView);
}

describe("BrowseToolsView feedback", () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockReset();
  });

  it("names the load while fetching tools", async () => {
    let resolveLoad!: (value: unknown) => void;
    vi.mocked(apiGet).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
    );
    const wrapper = mountTools();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar verktyg");

    resolveLoad({
      profession: { slug: "larare", label: "Lärare" },
      category: { slug: "planering", label: "Planering" },
      tools: [],
      curated_apps: [],
    });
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

    vi.mocked(apiGet).mockResolvedValueOnce({
      profession: { slug: "larare", label: "Lärare" },
      category: { slug: "planering", label: "Planering" },
      tools: [],
      curated_apps: [],
    });
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(apiGet).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Inga verktyg finns i denna kategori.");
    wrapper.unmount();
  });
});
