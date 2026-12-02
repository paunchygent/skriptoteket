import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import EditorToolMenu from "./EditorToolMenu.vue";

const apiMocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  isApiError: vi.fn(() => false),
}));

vi.mock("../../api/client", () => ({
  apiGet: apiMocks.apiGet,
  apiPost: vi.fn(),
  isApiError: apiMocks.isApiError,
}));

vi.mock("../../stores/auth", () => ({ useAuthStore: () => ({ user: { id: "editor-user" } }) }));

const wrappers: ReturnType<typeof mount>[] = [];

afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount());
  wrappers.length = 0;
  document.body.replaceChildren();
  apiMocks.apiGet.mockReset();
  vi.useRealTimers();
});

async function mountMenu() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/admin/tools/:toolId", component: { render: () => null } }],
  });
  await router.push("/admin/tools/current");
  await router.isReady();
  const Editor = defineComponent({
    setup() {
      return () =>
        h(EditorToolMenu, {
          activeToolId: "current",
          activeToolTitle: "Aktuellt verktyg",
          activeToolSlug: "current",
          canCreateTool: false,
        });
    },
  });

  const wrapper = mount(Editor, { attachTo: document.body, global: { plugins: [router, createPinia()] } });
  wrappers.push(wrapper);
  return { wrapper };
}

async function openMenu(wrapper: ReturnType<typeof mount>) {
  const trigger = wrapper.get('button[aria-haspopup="menu"]');
  await trigger.trigger("click");
  await flushPromises();
}

describe("EditorToolMenu feedback", () => {
  it("renders the shared loading line while my tools load", async () => {
    apiMocks.apiGet.mockReturnValueOnce(new Promise(() => {}));
    const { wrapper } = await mountMenu();
    await openMenu(wrapper);

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
  });

  it("renders the my-tools load failure and retries the load", async () => {
    apiMocks.apiGet.mockRejectedValueOnce(new Error("Nätverket gick ned."));
    const { wrapper } = await mountMenu();
    await openMenu(wrapper);
    await flushPromises();

    const failed = wrapper.find('[data-ui="load-failed"]');
    expect(failed.exists()).toBe(true);
    expect(failed.text()).toContain("Nätverket gick ned.");

    apiMocks.apiGet.mockResolvedValueOnce({ tools: [] });
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(apiMocks.apiGet).toHaveBeenCalledTimes(2);
  });

  it("renders the search load failure where the results would appear", async () => {
    apiMocks.apiGet.mockRejectedValueOnce(new Error("Sökningen misslyckades."));
    const { wrapper } = await mountMenu();
    await openMenu(wrapper);
    await flushPromises();

    const input = wrapper.find('input[placeholder="Sök på titel eller URL-namn…"]');
    expect(input.exists()).toBe(true);
    await input.setValue("matte");
    await flushPromises();

    const failures = wrapper.findAll('[data-ui="load-failed"]');
    expect(failures.length).toBeGreaterThanOrEqual(1);
    expect(failures.some((node) => node.text().includes("Sökningen misslyckades."))).toBe(true);
  });
});
