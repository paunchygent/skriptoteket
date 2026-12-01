import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import UiOutputUnknown from "./UiOutputUnknown.vue";

describe("UiOutputUnknown shared feedback", () => {
  it("renders the warning through SystemMessage and shows a new output again", async () => {
    const wrapper = mount(UiOutputUnknown, {
      props: { output: { kind: "mystery", rows: [1, 2] } },
    });

    const box = wrapper.get('[data-ui="system-message"]');
    expect(box.attributes("role")).toBe("status");
    expect(box.text()).toContain("Okänt output-format");
    expect(box.text()).toContain('"kind": "mystery"');

    await box.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-ui="system-message"]').exists()).toBe(false);

    await wrapper.setProps({ output: { kind: "other" } });
    expect(wrapper.get('[data-ui="system-message"]').text()).toContain("Okänt output-format");
    wrapper.unmount();
  });
});
