import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { UiLoadingLine } from "../../../components/ui";
import DocumentConverterResultActions from "./DocumentConverterResultActions.vue";

const baseProps = {
  actionErrorMessage: null,
  canDownload: false,
  canSave: false,
  processingLabel: null,
  loadFailedMessage: null,
  inlineErrorMessage: null,
  filenameExtension: null,
  filenameStem: "",
  isDownloading: false,
  isRetryDisabled: false,
  isSaving: false,
  resultStateLabel: "Klar",
};

describe("Document Converter result feedback", () => {
  it("shows processing through the shared loading line without an alert", () => {
    const wrapper = mount(DocumentConverterResultActions, {
      props: { ...baseProps, processingLabel: "Skapar PDF" },
    });
    try {
      const line = wrapper.get('[data-ui="loading-line"]');
      expect(line.attributes("role")).toBe("status");
      expect(wrapper.findComponent(UiLoadingLine).props("label")).toBe("Skapar PDF");
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });

  it("shows retryable failures through the shared load failure and retries", async () => {
    const wrapper = mount(DocumentConverterResultActions, {
      props: { ...baseProps, loadFailedMessage: "Det gick inte att skapa PDF:en." },
    });
    try {
      const failed = wrapper.get('[data-ui="load-failed"]');
      expect(failed.attributes("role")).toBe("alert");
      expect(failed.text()).toContain("Det gick inte att skapa PDF:en.");
      await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
      expect(wrapper.emitted("retry")).toHaveLength(1);

      await wrapper.setProps({ isRetryDisabled: true });
      expect(
        wrapper.get('[data-ui="load-failed-retry"]').attributes("disabled"),
      ).toBeDefined();
    } finally {
      wrapper.unmount();
    }
  });

  it("dismisses validation errors until they change", async () => {
    const wrapper = mount(DocumentConverterResultActions, {
      props: { ...baseProps, inlineErrorMessage: "Välj en fil som du vill konvertera." },
    });
    try {
      const alert = wrapper.get('[role="alert"]');
      expect(alert.text()).toContain("Välj en fil som du vill konvertera.");
      expect(alert.attributes("aria-live")).toBe("assertive");
      expect(alert.attributes("aria-atomic")).toBe("true");
      await wrapper.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);

      await wrapper.setProps({ inlineErrorMessage: "Välj filer med samma källformat." });
      expect(wrapper.get('[role="alert"]').text()).toContain("Välj filer med samma källformat.");
    } finally {
      wrapper.unmount();
    }
  });

  it.each(["Det gick inte att spara resultatet.", "Det gick inte att ladda ned resultatet."])(
    "announces action failure %s",
    async (message) => {
      const wrapper = mount(DocumentConverterResultActions, { props: baseProps });
      try {
        expect(wrapper.find('[role="alert"]').exists()).toBe(false);
        await wrapper.setProps({ actionErrorMessage: message });
        const alert = wrapper.get('[role="alert"]');
        expect(alert.text()).toBe(message);
        expect(alert.attributes("aria-live")).toBe("assertive");
        expect(alert.attributes("aria-atomic")).toBe("true");
        await wrapper.get('button[aria-label="Stäng"]').trigger("click");
        expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
