import { describe, expect, it, vi } from "vitest";

import { mountWithContext } from "../../test/utils";
import DraftLockBanner from "./DraftLockBanner.vue";

describe("DraftLockBanner feedback", () => {
  it("renders the acquiring wait as the shared loading line", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountWithContext(DraftLockBanner, {
        props: {
          state: "acquiring",
          message: null,
          expiresAt: null,
          canForce: false,
          isBusy: false,
        },
      });

      expect(wrapper.find('[data-ui="loading-line"]').exists()).toBe(true);
      await vi.advanceTimersByTimeAsync(300);
      expect(wrapper.find('[data-ui="loading-line"]').text()).toContain("Säkrar redigeringslås");
      expect(wrapper.find('[data-ui="system-message"]').exists()).toBe(false);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("renders a locked warning SystemMessage with the force action", async () => {
    const wrapper = mountWithContext(DraftLockBanner, {
      props: {
        state: "locked",
        message: null,
        expiresAt: null,
        canForce: true,
        isBusy: false,
      },
    });

    const message = wrapper.get('[data-ui="system-message"]');
    expect(message.attributes("role")).toBe("status");
    expect(wrapper.text()).toContain("Utkastet är låst av en annan användare.");
    const action = wrapper.get('[data-ui="system-message-action"]');
    expect(action.text()).toContain("Ta över lås");
    await action.trigger("click");
    expect(wrapper.emitted("force")).toEqual([[]]);
    wrapper.unmount();
  });

  it("names the busy force action while taking over", () => {
    const wrapper = mountWithContext(DraftLockBanner, {
      props: {
        state: "locked",
        message: null,
        expiresAt: null,
        canForce: true,
        isBusy: true,
      },
    });

    const action = wrapper.get('[data-ui="system-message-action"]');
    expect(action.text()).toContain("Tar över...");
    expect(action.attributes("disabled")).toBeDefined();
    wrapper.unmount();
  });

  it("renders the owner state as a success SystemMessage", () => {
    const wrapper = mountWithContext(DraftLockBanner, {
      props: {
        state: "owner",
        message: null,
        expiresAt: null,
        canForce: false,
        isBusy: false,
      },
    });

    const message = wrapper.get('[data-ui="system-message"]');
    expect(message.attributes("role")).toBe("status");
    expect(wrapper.text()).toContain("Du har redigeringslåset.");
    expect(wrapper.find('[data-ui="system-message-action"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
