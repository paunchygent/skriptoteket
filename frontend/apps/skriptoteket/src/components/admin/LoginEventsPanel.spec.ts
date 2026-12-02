import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import LoginEventsPanel from "./LoginEventsPanel.vue";

describe("LoginEventsPanel error feedback", () => {
  it("shows the shared loading line while events load", () => {
    const wrapper = mount(LoginEventsPanel, {
      props: { events: [], isLoading: true, errorMessage: null },
    });

    const loading = wrapper.get('[data-ui="loading-line"]');
    expect(loading.attributes("role")).toBe("status");
    expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    expect(wrapper.find("table").exists()).toBe(false);
    wrapper.unmount();
  });

  it("announces a load failure and removes the alert when loading succeeds", async () => {
    const wrapper = mount(LoginEventsPanel, {
      props: { events: [], isLoading: false, errorMessage: "Händelserna kunde inte hämtas" },
    });

    expect(wrapper.get('[role="alert"]').text()).toContain("Händelserna kunde inte hämtas");
    expect(wrapper.find("table").exists()).toBe(false);

    await wrapper.setProps({ errorMessage: null });
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Inga händelser hittades.");
    wrapper.unmount();
  });

  it("requests a reload through retry when the load fails", async () => {
    const wrapper = mount(LoginEventsPanel, {
      props: { events: [], isLoading: false, errorMessage: "Händelserna kunde inte hämtas" },
    });

    await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
    wrapper.unmount();
  });
});
