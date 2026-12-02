import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiGet, apiPost } from "../api/client";
import { UiLoadingLine } from "../components/ui";
import SuggestionNewView from "./SuggestionNewView.vue";

vi.mock("../api/client", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  isApiError: () => false,
}));
vi.mock("../composables/useToast", () => ({
  useToast: () => ({ success: vi.fn(), failure: vi.fn() }),
}));

function mountNew() {
  return mount(SuggestionNewView, {
    global: { stubs: { MicroHelp: true } },
  });
}

describe("SuggestionNewView feedback", () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockReset();
    vi.mocked(apiPost).mockReset();
  });

  it("names the load while fetching the form lists", () => {
    let resolveTaxonomy!: (value: unknown) => void;
    vi.mocked(apiGet).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveTaxonomy = resolve;
      }),
    );
    const wrapper = mountNew();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar formulär");
    resolveTaxonomy({ professions: [] });
    wrapper.unmount();
  });

  it("retries the load from the shared failure line", async () => {
    vi.mocked(apiGet).mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountNew();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    vi.mocked(apiGet).mockImplementation(async (path: string) => {
      if (path === "/api/v1/catalog/professions") return { professions: [] };
      if (path === "/api/v1/catalog/categories") return { categories: [] };
      throw new Error(`Unexpected request: ${path}`);
    });
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.find("form").exists()).toBe(true);
    wrapper.unmount();
  });

  it("runs the submit on the shared busy button", async () => {
    vi.mocked(apiGet).mockImplementation(async (path: string) => {
      if (path === "/api/v1/catalog/professions") {
        return { professions: [{ slug: "larare", label: "Lärare" }] };
      }
      if (path === "/api/v1/catalog/categories") {
        return { categories: [{ slug: "planering", label: "Planering" }] };
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    let resolveSubmit!: (value: unknown) => void;
    vi.mocked(apiPost).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSubmit = resolve;
      }),
    );
    const wrapper = mountNew();
    await flushPromises();

    await wrapper.get("#title").setValue("Ny gruppindelare");
    await wrapper.get("#description").setValue("Delar in elever i grupper.");
    await wrapper.find('input[type="checkbox"]').setValue(true);
    await wrapper.findAll('input[type="checkbox"]')[1]!.setValue(true);
    await wrapper.get("form").trigger("submit");

    const busy = wrapper.get('button[aria-busy="true"]');
    expect(busy.text()).toContain("Skicka förslag");
    expect(busy.attributes("aria-label")).toBe("Skickar");

    resolveSubmit({});
    await flushPromises();
    expect(wrapper.find('button[aria-busy="true"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
