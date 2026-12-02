/**
 * Exam workspace shared file notice (TASK-SKRIPT-REP-0078, S03).
 *
 * Expected behavior:
 *   Each reason renders one SystemMessage with the resolving action and the
 *   remaining glyph-only actions on the file row: a saved unreadable exam
 *   retries the load from the deep link (failure tone) with download and
 *   remove beside it; the same saved exam in a drawer row carries no
 *   shared action and no row retry, only download and remove; a refused
 *   draft downloads (info) with remove beside it; an unreadable
 *   draft downloads (failure) with remove beside it; a full Mina filer
 *   removes the browser draft (info) with retry and download beside it.
 *   The message carries no close button; while busy the action and every
 *   glyph button is disabled; clicks emit the matching event.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ExamWorkspaceFileNotice from "./ExamWorkspaceFileNotice.vue";
import {
  EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_PERMANENT_COPY,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_REMOVE_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_UNREADABLE_COPY,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_VAULT_FULL_COPY,
  EXAM_WORKSPACE_FILE_NOTICE_RETRY_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_SAVED_REMOVE_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_SAVED_UNREADABLE_COPY,
} from "./examWorkspaceFileNoticeCopy";

function actionButton(wrapper: ReturnType<typeof mount>) {
  return wrapper.get('[data-ui="system-message-action"]');
}

describe("ExamWorkspaceFileNotice", () => {
  it("shows the unreadable-saved-exam failure with a retry action and download and remove glyphs", async () => {
    const wrapper = mount(ExamWorkspaceFileNotice, {
      props: { busy: false, reason: "saved_unreadable" },
    });

    const message = wrapper.get('[data-test="exam-workspace-file-notice"] [data-ui="system-message"]');
    expect(message.attributes("role")).toBe("alert");
    expect(wrapper.get('[data-test="exam-workspace-file-notice-text"]').text()).toBe(
      EXAM_WORKSPACE_FILE_NOTICE_SAVED_UNREADABLE_COPY,
    );
    expect(actionButton(wrapper).text()).toBe("Försök igen");
    await actionButton(wrapper).trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);

    expect(wrapper.findAll(".notice__rest button").map((button) => button.attributes("data-test"))).toEqual([
      "exam-workspace-file-notice-download",
      "exam-workspace-file-notice-remove",
    ]);
    const remove = wrapper.get('[data-test="exam-workspace-file-notice-remove"]');
    expect(remove.attributes("aria-label")).toBe(EXAM_WORKSPACE_FILE_NOTICE_SAVED_REMOVE_NAME);
    expect(remove.text().trim()).toBe("");
    expect(wrapper.find('button[aria-label="Stäng"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("shows the drawer-row saved exam without any retry, only download and remove glyphs", async () => {
    const wrapper = mount(ExamWorkspaceFileNotice, {
      props: { busy: false, reason: "saved_unreadable_row" },
    });

    const message = wrapper.get('[data-test="exam-workspace-file-notice"] [data-ui="system-message"]');
    expect(message.attributes("role")).toBe("alert");
    expect(wrapper.get('[data-test="exam-workspace-file-notice-text"]').text()).toBe(
      EXAM_WORKSPACE_FILE_NOTICE_SAVED_UNREADABLE_COPY,
    );
    expect(wrapper.find('[data-ui="system-message-action"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="exam-workspace-file-notice-retry"]').exists()).toBe(false);

    expect(wrapper.findAll(".notice__rest button").map((button) => button.attributes("data-test"))).toEqual([
      "exam-workspace-file-notice-download",
      "exam-workspace-file-notice-remove",
    ]);
    const remove = wrapper.get('[data-test="exam-workspace-file-notice-remove"]');
    expect(remove.attributes("aria-label")).toBe(EXAM_WORKSPACE_FILE_NOTICE_SAVED_REMOVE_NAME);
    expect(remove.text().trim()).toBe("");
    expect(wrapper.find('button[aria-label="Stäng"]').exists()).toBe(false);

    await wrapper.get('[data-test="exam-workspace-file-notice-download"]').trigger("click");
    await wrapper.get('[data-test="exam-workspace-file-notice-remove"]').trigger("click");
    expect(wrapper.emitted("download")).toHaveLength(1);
    expect(wrapper.emitted("remove")).toHaveLength(1);
    expect(wrapper.emitted("retry")).toBeUndefined();
    wrapper.unmount();
  });

  it("shows the refused-draft info with a download action and a remove glyph", async () => {
    const wrapper = mount(ExamWorkspaceFileNotice, {
      props: { busy: false, reason: "guest_permanent" },
    });

    const message = wrapper.get('[data-test="exam-workspace-file-notice"] [data-ui="system-message"]');
    expect(message.attributes("role")).toBe("status");
    expect(wrapper.get('[data-test="exam-workspace-file-notice-text"]').text()).toBe(
      EXAM_WORKSPACE_FILE_NOTICE_GUEST_PERMANENT_COPY,
    );
    expect(actionButton(wrapper).text()).toBe(EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_NAME);
    await actionButton(wrapper).trigger("click");
    expect(wrapper.emitted("download")).toHaveLength(1);

    expect(wrapper.findAll(".notice__rest button").map((button) => button.attributes("data-test"))).toEqual([
      "exam-workspace-file-notice-remove",
    ]);
    const remove = wrapper.get('[data-test="exam-workspace-file-notice-remove"]');
    expect(remove.attributes("aria-label")).toBe(EXAM_WORKSPACE_FILE_NOTICE_GUEST_REMOVE_NAME);
    wrapper.unmount();
  });

  it("shows the older-format failure with a download action and a remove glyph", async () => {
    const wrapper = mount(ExamWorkspaceFileNotice, {
      props: { busy: false, reason: "guest_unreadable" },
    });

    const message = wrapper.get('[data-test="exam-workspace-file-notice"] [data-ui="system-message"]');
    expect(message.attributes("role")).toBe("alert");
    expect(wrapper.get('[data-test="exam-workspace-file-notice-text"]').text()).toBe(
      EXAM_WORKSPACE_FILE_NOTICE_GUEST_UNREADABLE_COPY,
    );
    expect(actionButton(wrapper).text()).toBe(EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_NAME);
    await actionButton(wrapper).trigger("click");
    expect(wrapper.emitted("download")).toHaveLength(1);

    expect(wrapper.findAll(".notice__rest button").map((button) => button.attributes("data-test"))).toEqual([
      "exam-workspace-file-notice-remove",
    ]);
    wrapper.unmount();
  });

  it("shows the vault-full info with a remove action and retry and download glyphs", async () => {
    const wrapper = mount(ExamWorkspaceFileNotice, {
      props: { busy: false, reason: "guest_vault_full" },
    });

    const message = wrapper.get('[data-test="exam-workspace-file-notice"] [data-ui="system-message"]');
    expect(message.attributes("role")).toBe("status");
    expect(wrapper.get('[data-test="exam-workspace-file-notice-text"]').text()).toBe(
      EXAM_WORKSPACE_FILE_NOTICE_GUEST_VAULT_FULL_COPY,
    );
    expect(actionButton(wrapper).text()).toBe(EXAM_WORKSPACE_FILE_NOTICE_GUEST_REMOVE_NAME);
    await actionButton(wrapper).trigger("click");
    expect(wrapper.emitted("remove")).toHaveLength(1);

    expect(wrapper.findAll(".notice__rest button").map((button) => button.attributes("data-test"))).toEqual([
      "exam-workspace-file-notice-retry",
      "exam-workspace-file-notice-download",
    ]);
    const retry = wrapper.get('[data-test="exam-workspace-file-notice-retry"]');
    expect(retry.attributes("aria-label")).toBe(EXAM_WORKSPACE_FILE_NOTICE_RETRY_NAME);
    await retry.trigger("click");
    await wrapper.get('[data-test="exam-workspace-file-notice-download"]').trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
    expect(wrapper.emitted("download")).toHaveLength(1);
    wrapper.unmount();
  });

  it("disables the action and every glyph button while busy", () => {
    for (const reason of [
      "guest_permanent",
      "guest_vault_full",
      "saved_unreadable",
      "saved_unreadable_row",
      "guest_unreadable",
    ] as const) {
      const wrapper = mount(ExamWorkspaceFileNotice, {
        props: { busy: true, reason },
      });

      const buttons = wrapper.findAll("button");
      expect(buttons.length).toBeGreaterThan(0);
      for (const button of buttons) {
        expect(button.attributes("disabled")).toBeDefined();
      }
      wrapper.unmount();
    }
  });
});
