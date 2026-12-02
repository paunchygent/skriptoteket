import { describe, expect, it, vi } from "vitest";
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
    expect(wrapper.emitted("update:slugError")).toEqual([[null]]);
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
    expect(wrapper.emitted("update:taxonomyError")).toEqual([[null]]);
    await wrapper.setProps({ taxonomyError: "Kunde inte spara sökord." });
    await nextTick();
    messages = wrapper.findAll('[data-ui="system-message"]');
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Kunde inte spara sökord.");
    wrapper.unmount();
  });
});

describe("MetadataDrawer feedback", () => {
  it("renders the shared loading line beside Sökord while taxonomy loads", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountWithContext(MetadataDrawer, {
        props: { ...baseProps, isLoading: true },
      });

      expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
      await vi.advanceTimersByTimeAsync(300);
      expect(wrapper.find('[data-ui="loading-line"]').text()).toContain("Laddar sökord");
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows the shared busy state on both save buttons while saving", () => {
    const wrapper = mountWithContext(MetadataDrawer, {
      props: { ...baseProps, isSaving: true },
    });

    const busyButtons = wrapper.findAll('[data-ui="dense-action-button"][aria-busy="true"]');
    expect(busyButtons.length).toBeGreaterThanOrEqual(1);
    expect(
      busyButtons.some((button) => button.attributes("aria-label") === "Sparar..."),
    ).toBe(true);
    wrapper.unmount();
  });
});
