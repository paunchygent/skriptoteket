import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import UiOutputNotice from "./UiOutputNotice.vue";

describe("UiOutputNotice shared feedback", () => {
  it("keeps a persisted error notice polite on initial render", () => {
    const wrapper = mount(UiOutputNotice, {
      props: {
        output: { kind: "notice", level: "error", message: "Underlaget kunde inte läsas." },
      },
    });

    const notice = wrapper.get('[data-ui="system-message"]');
    expect(notice.attributes("role")).toBe("status");
    expect(notice.attributes("aria-live")).toBe("polite");
    expect(notice.text()).toContain("Underlaget kunde inte läsas.");
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("dismisses the current notice and announces the next output", async () => {
    const wrapper = mount(UiOutputNotice, {
      props: {
        output: { kind: "notice", level: "warning", message: "Tre rader saknar värde." },
        density: "compact",
      },
    });

    const box = wrapper.get('[data-ui="system-message"]');
    expect(box.attributes("role")).toBe("status");
    expect(box.attributes("aria-live")).toBe("polite");
    expect(box.text()).toContain("Tre rader saknar värde.");

    await box.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-ui="system-message"]').exists()).toBe(false);

    await wrapper.setProps({
      output: { kind: "notice", level: "error", message: "Underlaget kunde inte läsas." },
    });
    const next = wrapper.get('[data-ui="system-message"]');
    expect(next.attributes("role")).toBe("status");
    expect(next.attributes("aria-live")).toBe("polite");
    expect(next.text()).toContain("Underlaget kunde inte läsas.");
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
