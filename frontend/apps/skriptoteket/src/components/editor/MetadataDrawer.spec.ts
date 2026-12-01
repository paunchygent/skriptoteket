import { describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { mountWithContext } from "../../test/utils";
import MetadataDrawer from "./MetadataDrawer.vue";

const baseProps = {
  isOpen: true,
  variant: "panel",
  metadataTitle: "Mattest",
  metadataSlug: "mattest",
  metadataSummary: "Sammanfattning",
  canEditSlug: true,
  slugError: null,
  professions: [],
  categories: [],
  selectedProfessionIds: [],
  selectedCategoryIds: [],
  taxonomyError: null,
  isLoading: false,
  isSaving: false,
} as const;

describe("MetadataDrawer", () => {
  it("dismisses the slug error locally and shows a new error again", async () => {
    const wrapper = mountWithContext(MetadataDrawer, {
      props: { ...baseProps, slugError: "URL-namnet är upptaget." },
    });

    let messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("URL-namnet är upptaget.");
    expect(messages[0].attributes("role")).toBe("alert");
    await messages[0].get('button[aria-label="Stäng"]').trigger("click");
    await nextTick();

    expect(wrapper.findAll('[data-ui="system-message"]')).toHaveLength(0);
    await wrapper.setProps({ slugError: "URL-namnet är ogiltigt." });
    await nextTick();
    messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("URL-namnet är ogiltigt.");
    wrapper.unmount();
  });

  it("dismisses the taxonomy error locally and shows a new error again", async () => {
    const wrapper = mountWithContext(MetadataDrawer, {
      props: { ...baseProps, taxonomyError: "Kunde inte ladda sökord." },
    });

    let messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Kunde inte ladda sökord.");
    expect(messages[0].attributes("role")).toBe("alert");
    await messages[0].get('button[aria-label="Stäng"]').trigger("click");
    await nextTick();

    expect(wrapper.findAll('[data-ui="system-message"]')).toHaveLength(0);
    await wrapper.setProps({ taxonomyError: "Kunde inte spara sökord." });
    await nextTick();
    messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Kunde inte spara sökord.");
    wrapper.unmount();
  });
});
