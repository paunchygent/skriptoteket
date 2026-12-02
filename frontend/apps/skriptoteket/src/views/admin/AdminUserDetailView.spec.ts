import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAdminUser, getAdminUserLoginEvents } from "../../composables/admin/useAdminUsers";
import { UiLoadingLine } from "../../components/ui";
import AdminUserDetailView from "./AdminUserDetailView.vue";

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { userId: "user-1" } }),
  RouterLink: { template: "<a><slot /></a>" },
}));
vi.mock("../../composables/admin/useAdminUsers", () => ({
  getAdminUser: vi.fn(),
  getAdminUserLoginEvents: vi.fn(),
}));

function mountDetail() {
  return mount(AdminUserDetailView, {
    global: { stubs: { LoginEventsPanel: true } },
  });
}

const user = {
  id: "user-1",
  email: "teacher@example.test",
  role: "teacher",
  is_active: true,
  failed_login_attempts: 0,
  last_login_at: null,
  last_failed_login_at: null,
  locked_until: null,
};

describe("AdminUserDetailView feedback", () => {
  beforeEach(() => {
    vi.mocked(getAdminUser).mockReset();
    vi.mocked(getAdminUserLoginEvents).mockReset();
    vi.mocked(getAdminUserLoginEvents).mockResolvedValue({ events: [] } as never);
  });

  it("names the load while fetching the user", () => {
    vi.mocked(getAdminUser).mockReturnValueOnce(
      new Promise<never>(() => {}),
    );
    const wrapper = mountDetail();

    expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
    expect(wrapper.getComponent(UiLoadingLine).props("label")).toBe("Laddar användare");
    wrapper.unmount();
  });

  it("retries the load from the shared failure line", async () => {
    vi.mocked(getAdminUser).mockRejectedValueOnce(new Error("Nätverksfel"));
    const wrapper = mountDetail();
    await flushPromises();

    const failure = wrapper.get('[data-ui="load-failed"]');
    expect(failure.attributes("role")).toBe("alert");
    expect(failure.text()).toContain("Nätverksfel");

    vi.mocked(getAdminUser).mockResolvedValueOnce({ user } as never);
    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(getAdminUser).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("teacher@example.test");
    wrapper.unmount();
  });
});
