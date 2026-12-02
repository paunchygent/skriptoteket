import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import HelpTopicLoadError from "./HelpTopicLoadError.vue";
import { useHelp } from "../useHelp";

describe("HelpTopicLoadError", () => {
  it("announces the failed topic and lets the teacher recover to the index without closing help", async () => {
    const help = useHelp();
    help.isOpen.value = true;
    help.showTopic("login");
    const wrapper = mount(HelpTopicLoadError);
    try {
      const failure = wrapper.get('[data-ui="load-failed"]');
      expect(failure.attributes("role")).toBe("alert");
      expect(failure.text()).toContain("Hjälpavsnittet kunde inte laddas.");
      expect(wrapper.get('a[href="#help-index"]').text()).toContain("Till hjälpindex");
      await wrapper.get('a[href="#help-index"]').trigger("click");
      expect(help.activeTopic.value).toBeNull();
      expect(help.isOpen.value).toBe(true);
    } finally {
      wrapper.unmount();
      help.close({ restoreFocus: false });
    }
  });

  it("requests a fresh load when the retry action is used", async () => {
    const help = useHelp();
    help.isOpen.value = true;
    const wrapper = mount(HelpTopicLoadError);
    try {
      await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
      expect(wrapper.emitted("retry")).toHaveLength(1);
    } finally {
      wrapper.unmount();
      help.close({ restoreFocus: false });
    }
  });
});
