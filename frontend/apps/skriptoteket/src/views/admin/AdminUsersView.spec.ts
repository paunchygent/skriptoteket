import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listAdminUsers } from "../../composables/admin/useAdminUsers";
import { UiLoadingLine } from "../../components/ui";
import AdminUsersView from "./AdminUsersView.vue";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  RouterLink: { template: "<a><slot /></a>" },
}));
vi.mock("../../composables/admin/useAdminUsers", () => ({
  listAdminUsers: vi.fn(),
}));

function mountUsers() {
  return mount(AdminUsersView);
}

describe("AdminUsersView feedback", () => {
  beforeEach(() => {
    vi.mocked(listAdminUsers).mockReset();
  });

  it("names the load while fetching users", () => {
    vi.mocked(listAdminUsers).mockReturnValueOnce(
      new Promise<never>(() => {}),
    );
    const wrapper = mountUsers();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar användare");
    wrapper.unmount();
  });

  it("retries the load from the shared failure line", async () => {
    vi.mocked(listAdminUsers).mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountUsers();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    vi.mocked(listAdminUsers).mockResolvedValueOnce({ users: [], total: 0 });
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(listAdminUsers).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Inga användare hittades.");
    wrapper.unmount();
  });
});
