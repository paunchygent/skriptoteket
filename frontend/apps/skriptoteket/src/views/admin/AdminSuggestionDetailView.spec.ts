import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiGet, apiPost } from "../../api/client";
import { UiLoadingLine } from "../../components/ui";
import AdminSuggestionDetailView from "./AdminSuggestionDetailView.vue";

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { id: "suggestion-1" } }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
  RouterLink: { template: "<a><slot /></a>" },
}));
vi.mock("../../api/client", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  isApiError: () => false,
}));
vi.mock("../../composables/useToast", () => ({
  useToast: () => ({ success: vi.fn(), failure: vi.fn() }),
}));

const suggestion = {
  id: "suggestion-1",
  title: "Nytt verktyg",
  description: "Beskrivning",
  status: "pending_review",
  submitted_by_user_id: "user-1",
  profession_slugs: [],
  category_slugs: [],
  reviewed_at: null,
  reviewed_by_user_id: null,
  review_rationale: null,
  draft_tool_id: null,
  created_at: "2026-11-01T10:00:00Z",
};

function mockTaxonomy() {
  vi.mocked(apiGet).mockImplementation(async (path: string) => {
    if (path === "/api/v1/catalog/professions") return { professions: [] };
    if (path === "/api/v1/catalog/categories") return { categories: [] };
    if (path === "/api/v1/admin/suggestions/suggestion-1") {
      return { suggestion, decisions: [] };
    }
    throw new Error(`Unexpected request: ${path}`);
  });
}

function mountDetail() {
  return mount(AdminSuggestionDetailView);
}

describe("AdminSuggestionDetailView feedback", () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockReset();
    vi.mocked(apiPost).mockReset();
  });

  it("names the load while fetching the suggestion", async () => {
    let resolveTaxonomy!: (value: unknown) => void;
    vi.mocked(apiGet).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveTaxonomy = resolve;
      }),
    );
    const wrapper = mountDetail();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar förslaget");

    resolveTaxonomy({ professions: [] });
    await flushPromises();
    wrapper.unmount();
  });

  it("retries the load from the shared failure line", async () => {
    vi.mocked(apiGet).mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountDetail();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    mockTaxonomy();
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Nytt verktyg");
    wrapper.unmount();
  });

  it("runs the decision on the shared busy button", async () => {
    mockTaxonomy();
    let resolveDecision!: (value: unknown) => void;
    vi.mocked(apiPost).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDecision = resolve;
      }),
    );
    const wrapper = mountDetail();
    await flushPromises();

    await wrapper.get("#rationale").setValue("Bra idé.");
    await wrapper.findAll("button").find((button) => button.text() === "Spara beslut")!.trigger("click");

    const busy = wrapper.get('button[aria-busy="true"]');
    expect(busy.text()).toContain("Spara beslut");

    resolveDecision({});
    await flushPromises();
    expect(wrapper.find('button[aria-busy="true"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
