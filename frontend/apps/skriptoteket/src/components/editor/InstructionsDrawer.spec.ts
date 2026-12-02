import { describe, expect, it, vi } from "vitest";

import { mountWithContext } from "../../test/utils";
import InstructionsDrawer from "./InstructionsDrawer.vue";

describe("InstructionsDrawer feedback", () => {
  it("shows the shared busy state on save while saving", () => {
    const wrapper = mountWithContext(InstructionsDrawer, {
      props: {
        isOpen: true,
        variant: "panel",
        usageInstructions: "Instruktioner",
        isSaving: true,
        isReadOnly: false,
      },
    });

    const busyButtons = wrapper.findAll('[data-ui="dense-action-button"][aria-busy="true"]');
    expect(busyButtons.length).toBeGreaterThanOrEqual(1);
    expect(
      busyButtons.some((button) => button.attributes("aria-label") === "Sparar..."),
    ).toBe(true);
    wrapper.unmount();
  });

  it("renders the preview wait as the shared loading line", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountWithContext(InstructionsDrawer, {
        props: {
          isOpen: true,
          variant: "drawer",
          usageInstructions: "# Titel\n\nText",
          isSaving: false,
          isReadOnly: false,
        },
        global: {
          stubs: {
            UiMarkdown: {
              template: "<div />",
              async setup() {
                await new Promise(() => {});
              },
            },
          },
        },
      });

      // Enable preview mode through the non-panel toggle.
      const toggle = wrapper.find('button[aria-label="Förhandsgranska instruktionerna"]');
      expect(toggle.exists()).toBe(true);
      await toggle.trigger("click");

      expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
      await vi.advanceTimersByTimeAsync(300);
      expect(wrapper.find('[data-ui="loading-line"]').text()).toContain(
        "Laddar förhandsgranskning",
      );
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
