import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { mountWithContext } from "../../test/utils";
import MaintainersDrawer from "./MaintainersDrawer.vue";

describe("MaintainersDrawer add-editor row", () => {
  it("keeps the e-mail field and its add button in one non-wrapping row", () => {
    const wrapper = mount(MaintainersDrawer, {
      props: {
        isOpen: true,
        maintainers: [],
        ownerUserId: null,
        isSuperuser: true,
        isLoading: false,
        isSaving: false,
        error: null,
      },
    });
    const input = wrapper.get("#maintainer-email");
    const row = input.element.parentElement!;
    const rowClasses = Array.from(row.classList);

    expect(rowClasses).toContain("flex-nowrap");
    expect(rowClasses).not.toContain("flex-col");
    expect(rowClasses).not.toContain("flex-wrap");
    expect(rowClasses.some((name) => name.startsWith("sm:flex"))).toBe(false);
    expect(input.classes()).toContain("min-w-0");
    expect(input.classes()).toContain("flex-1");
    expect(row.querySelector("button[type='submit']")?.textContent?.trim()).toBe("Lägg till");
    wrapper.unmount();
  });

  it("dismisses the error message locally and shows a new error again", async () => {
    const wrapper = mountWithContext(MaintainersDrawer, {
      props: {
        isOpen: true,
        maintainers: [],
        ownerUserId: null,
        isSuperuser: true,
        isLoading: false,
        isSaving: false,
        error: "Kunde inte spara.",
      },
    });

    let messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Kunde inte spara.");
    expect(messages[0].attributes("role")).toBe("alert");
    await messages[0].get('button[aria-label="Stäng"]').trigger("click");
    await nextTick();

    expect(wrapper.findAll('[data-ui="system-message"]')).toHaveLength(0);
    await wrapper.setProps({ error: "Kunde inte spara igen." });
    await nextTick();
    messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Kunde inte spara igen.");
    wrapper.unmount();
  });
});
