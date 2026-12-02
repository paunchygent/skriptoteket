/**
 * Exam workspace header autosave status slot (TASK-SKRIPT-40-04-17, T1; TASK-SKRIPT-REP-0078 phase B).
 *
 * Expected behavior:
 *   The one status slot at the header's right end renders the shared
 *   UiSaveStatus: the saved text while stored, `Sparar…` while storing, and
 *   `Inte sparat` with the failure reason and a retry action after a failed
 *   store. The retry stores the pending edit again. While the tab lost its
 *   edit lease the line stays empty: retrying cannot succeed while
 *   read-only, and the lease notice owns that message. There is no Spara
 *   button and no Spara menu.
 */

import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";

import { UiSaveStatus } from "../../../components/ui";
import { AUTOSAVE_FAILURE_COPY, LEASE_LOST_COPY } from "./useExamWorkspaceSaveStatus";
import { mountHeader } from "./ExamWorkspaceHeader.specSupport";

const LINE = '[data-ui="save-status-line"]';
const FAILED = '[data-save-status="failed"]';
const ACTION = '[data-ui="system-message-action"]';

beforeEach(() => {
  setActivePinia(createPinia());
});

describe("ExamWorkspaceHeader save state", () => {
  it("shows the saved text with no tooltip", () => {
    const wrapper = mountHeader({ saveState: "saved", saveText: "Sparat 14:05", saveTitle: null });
    expect(wrapper.get(LINE).text()).toBe("Sparat 14:05");
    expect(wrapper.get('[data-test="exam-workspace-save-state"]').attributes("title")).toBeUndefined();
    expect(wrapper.find(FAILED).exists()).toBe(false);
    wrapper.unmount();
  });

  it("shows Sparar… while storing", () => {
    const wrapper = mountHeader({ saveState: "saving", saveText: "Sparar…" });
    expect(wrapper.get(LINE).text()).toBe("Sparar…");
    wrapper.unmount();
  });

  it("shows Inte sparat with a failed store's reason and retries the save from its action", async () => {
    const wrapper = mountHeader({
      saveState: "unsaved",
      saveText: "Inte sparat",
      saveTitle: AUTOSAVE_FAILURE_COPY,
      saveRetryable: true,
    });
    expect(wrapper.get(LINE).text()).toBe("Inte sparat");
    expect(wrapper.get(FAILED).text()).toContain(AUTOSAVE_FAILURE_COPY);
    expect(wrapper.findComponent(UiSaveStatus).props("retryable")).toBe(true);
    expect(wrapper.findComponent(UiSaveStatus).props("compact")).toBe(true);
    const failed = wrapper.get(FAILED);
    expect(failed.attributes("aria-label")).toBe(AUTOSAVE_FAILURE_COPY);
    expect(failed.get("[title]").attributes("title")).toBe(AUTOSAVE_FAILURE_COPY);
    const slot = wrapper.get(".ws-status-slot");
    expect(slot.attributes("title")).toBeUndefined();
    expect(slot.attributes("aria-label")).toBeUndefined();
    expect(slot.attributes("role")).toBeUndefined();
    await wrapper.get(ACTION).trigger("click");
    expect(wrapper.emitted("retrySave")).toHaveLength(1);
    wrapper.unmount();
  });

  it("shows a refusal's reason with no action, since a retry cannot succeed until the field is fixed", () => {
    const reason = "Provet sparades inte: frågor som fortfarande konverteras går inte att ändra.";
    const wrapper = mountHeader({
      saveState: "unsaved",
      saveText: "Inte sparat",
      saveTitle: reason,
      saveRetryable: false,
    });
    expect(wrapper.get(LINE).text()).toBe("Inte sparat");
    expect(wrapper.get(FAILED).text()).toContain(reason);
    expect(wrapper.find(ACTION).exists()).toBe(false);
    expect(wrapper.findComponent(UiSaveStatus).props("retryable")).toBe(false);
    expect(wrapper.findComponent(UiSaveStatus).props("compact")).toBe(true);
    const failed = wrapper.get(FAILED);
    expect(failed.attributes("aria-label")).toBe(reason);
    expect(failed.get("[title]").attributes("title")).toBe(reason);
    wrapper.unmount();
  });

  it("keeps the full failed copy on phone with the wrapper tooltip and no compact truncation", () => {
    const target = document.createElement("div");
    target.id = "app-topbar-page-slot";
    document.body.appendChild(target);
    const wrapper = mountHeader({
      isPhone: true,
      saveState: "unsaved",
      saveText: "Inte sparat",
      saveTitle: AUTOSAVE_FAILURE_COPY,
      saveRetryable: true,
    });
    expect(wrapper.findComponent(UiSaveStatus).props("compact")).toBe(false);
    const failed = wrapper.get(FAILED);
    expect(failed.text()).toContain(AUTOSAVE_FAILURE_COPY);
    expect(failed.attributes("aria-label")).toBeUndefined();
    expect(failed.find("[title]").exists()).toBe(false);
    const slot = wrapper.get(".ws-status-slot");
    expect(slot.attributes("title")).toBe(AUTOSAVE_FAILURE_COPY);
    expect(slot.attributes("aria-label")).toBe(AUTOSAVE_FAILURE_COPY);
    expect(slot.attributes("role")).toBe("group");
    wrapper.unmount();
    target.remove();
  });

  it("leaves the line empty while the lease is lost instead of claiming Sparat or Inte sparat", () => {
    const wrapper = mountHeader({
      saveState: "unsaved",
      saveText: "Inte sparat",
      saveTitle: LEASE_LOST_COPY,
    });
    const status = wrapper.get('[data-test="exam-workspace-save-state"]');
    expect(status.find(LINE).exists()).toBe(false);
    expect(status.text()).not.toContain("Sparat");
    expect(status.text()).not.toContain("Inte sparat");
    expect(status.find(FAILED).exists()).toBe(false);
    wrapper.unmount();
  });

  it("has no Spara button and no Spara menu", () => {
    const wrapper = mountHeader();
    expect(wrapper.find('[data-test="exam-workspace-save"]').exists()).toBe(false);
    expect(wrapper.find('[aria-haspopup="menu"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
