/**
 * Exam workspace Exportera menu: the last export's result renders through SystemMessage.
 *
 * Expected behavior (TASK-SKRIPT-REP-0078, S03/S07):
 *   What the last export made renders as a dismissible success SystemMessage.
 *   Closing it hides it; a new result shows it again.
 */

import { createTestingPinia } from "@pinia/testing";
import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import { adminUser } from "../ExamWorkspaceSlice.specSupport";
import ExamWorkspaceExportMenu from "./ExamWorkspaceExportMenu.vue";
import { examWorkspaceProvidersPlugin } from "./examWorkspaceProviders.specSupport";
import { serverExamWorkspaceStore } from "./examWorkspaceStore";

function mountMenu(result: string | null): VueWrapper {
  return mount(ExamWorkspaceExportMenu, {
    attachTo: document.body,
    global: {
      plugins: [
        createTestingPinia({
          createSpy: vi.fn,
          initialState: { auth: { user: adminUser } },
        }),
        examWorkspaceProvidersPlugin({ store: serverExamWorkspaceStore }),
      ],
    },
    props: {
      blockers: [],
      disabled: false,
      fixDisabled: false,
      suggestBusy: false,
      exportingTarget: null,
      exportingDestination: null,
      savedExports: {},
      result,
      checklistCount: 0,
      zeroPoints: false,
      isPhone: false,
    },
  });
}

async function openMenu(wrapper: VueWrapper): Promise<void> {
  await wrapper.get('[data-test="exam-workspace-export"]').trigger("click");
}

function resultLine(): HTMLElement | null {
  return document.body.querySelector('[data-test="exam-workspace-export-menu-result"]');
}

describe("ExamWorkspaceExportMenu result message", () => {
  afterEach(() => document.body.replaceChildren());

  it("hides the result on dismiss and shows a new result again", async () => {
    const wrapper = mountMenu("QTI-paketet är skapat.");
    await openMenu(wrapper);

    const line = resultLine();
    expect(line).not.toBeNull();
    expect(line?.getAttribute("role")).toBe("status");
    expect(line?.textContent).toContain("QTI-paketet är skapat.");
    const close = line?.querySelector('button[aria-label="Stäng"]');
    expect(close instanceof HTMLElement).toBe(true);
    (close as HTMLElement).click();
    await nextTick();
    expect(resultLine()).toBeNull();

    await wrapper.setProps({ result: "Word-filen är skapad." });
    await nextTick();
    expect(resultLine()?.textContent).toContain("Word-filen är skapad.");
    wrapper.unmount();
  });
});
