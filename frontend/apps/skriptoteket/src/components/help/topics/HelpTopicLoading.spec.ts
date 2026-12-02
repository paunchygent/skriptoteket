import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import HelpTopicLoading from "./HelpTopicLoading.vue";
import { useHelp } from "../useHelp";

describe("HelpTopicLoading", () => {
  it("names the help load and keeps the way back to the index", async () => {
    vi.useFakeTimers();
    const help = useHelp();
    help.isOpen.value = true;
    const wrapper = mount(HelpTopicLoading);
    try {
      const loading = wrapper.get('[data-ui="loading-line"]');
      expect(loading.attributes("role")).toBe("status");
      vi.advanceTimersByTime(300);
      await nextTick();
      expect(loading.text()).toContain("Laddar hjälp");
      await wrapper.get('a[href="#help-index"]').trigger("click");
      expect(help.activeTopic.value).toBeNull();
      expect(help.isOpen.value).toBe(true);
    } finally {
      wrapper.unmount();
      help.close({ restoreFocus: false });
      vi.useRealTimers();
    }
  });
});
