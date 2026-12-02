import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import FofServiceCluster from "./FofServiceCluster.vue";

function mountCluster(overrides: Record<string, unknown> = {}) {
  return mount(FofServiceCluster, {
    props: {
      runtimeBootError: null,
      canStart: true,
      canPause: false,
      canRestart: false,
      canToggleMute: false,
      startLabel: "Start",
      pauseLabel: "Pausa",
      muteLabel: "Ljud på",
      isSettingsOpen: false,
      ...overrides,
    },
  });
}

describe("FofServiceCluster runtime feedback", () => {
  it("hides the load failure without a runtime error", () => {
    const wrapper = mountCluster();
    try {
      expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });

  it("shows the runtime boot failure through the shared load failure and retries", async () => {
    const wrapper = mountCluster({ runtimeBootError: "Pixi failed to initialize." });
    try {
      const failed = wrapper.get('[data-ui="load-failed"]');
      expect(failed.attributes("role")).toBe("alert");
      expect(failed.text()).toContain("Pixi failed to initialize.");
      await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
      expect(wrapper.emitted("retry-runtime")).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });
});
