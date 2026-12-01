import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import UiOutputVegaLite from "./UiOutputVegaLite.vue";

describe("UiOutputVegaLite shared feedback", () => {
  it("renders the warning through SystemMessage and shows a new output again", async () => {
    const wrapper = mount(UiOutputVegaLite, {
      props: { output: { kind: "vega_lite", spec: { mark: "bar" } } },
    });

    const box = wrapper.get('[data-ui="system-message"]');
    expect(box.attributes("role")).toBe("status");
    expect(box.text()).toContain("Vega-Lite stöds inte ännu i klienten.");

    await box.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-ui="system-message"]').exists()).toBe(false);

    await wrapper.setProps({ output: { kind: "vega_lite", spec: { mark: "line" } } });
    expect(wrapper.get('[data-ui="system-message"]').text()).toContain(
      "Vega-Lite stöds inte ännu i klienten.",
    );
    wrapper.unmount();
  });
});
