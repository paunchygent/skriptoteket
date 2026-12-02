import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import { useCatalogFilters } from "../composables/useCatalogFilters";
import { UiLoadingLine } from "../components/ui";
import BrowseFlatView from "./BrowseFlatView.vue";

vi.mock("../composables/useCatalogFilters", () => ({
  useCatalogFilters: vi.fn(),
}));
vi.mock("../composables/useFavorites", () => ({
  useFavorites: () => ({ toggleFavorite: vi.fn(), isToggling: () => false }),
}));

function mockFilters(overrides: Record<string, unknown> = {}) {
  vi.mocked(useCatalogFilters).mockReturnValue({
    items: ref([]),
    professions: ref([]),
    categories: ref([]),
    selectedProfessions: ref([]),
    selectedCategories: ref([]),
    searchTerm: ref(""),
    searchInput: ref(""),
    favoritesOnly: ref(false),
    curatedOnly: ref(false),
    isLoading: ref(false),
    errorMessage: ref(null),
    toggleProfession: vi.fn(),
    toggleCategory: vi.fn(),
    setFavoritesOnly: vi.fn(),
    setCuratedOnly: vi.fn(),
    clearFilters: vi.fn(),
    retryCatalogLoad: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useCatalogFilters>);
}

function mountFlat() {
  return mount(BrowseFlatView, {
    global: { stubs: { CatalogItemCard: true, UiSearchBar: true } },
  });
}

describe("BrowseFlatView feedback", () => {
  beforeEach(() => {
    vi.mocked(useCatalogFilters).mockReset();
  });

  it("names the catalog load while fetching", () => {
    mockFilters({ isLoading: ref(true) });
    const wrapper = mountFlat();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(
      wrapper.findAllComponents(UiLoadingLine).map((line) => line.props("label")),
    ).toContain("Laddar katalogen");
    wrapper.unmount();
  });

  it("retries the load from the shared failure line", async () => {
    const retryCatalogLoad = vi.fn();
    mockFilters({ errorMessage: ref("Det gick inte att ladda katalogen."), retryCatalogLoad });
    const wrapper = mountFlat();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Det gick inte att ladda katalogen.");

    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    expect(retryCatalogLoad).toHaveBeenCalledTimes(1);
    await flushPromises();
    wrapper.unmount();
  });

  it("lists catalog items after a successful load", async () => {
    mockFilters({
      items: ref([
        {
          kind: "tool",
          id: "tool-1",
          title: "Filverktyg",
          summary: null,
          slug: "filverktyg",
          is_favorite: false,
        },
      ]),
    });
    const wrapper = mountFlat();
    await flushPromises();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(false);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("1 objekt");
    wrapper.unmount();
  });
});
