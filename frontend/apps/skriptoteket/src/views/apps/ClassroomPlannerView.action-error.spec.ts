/** Root planner view: action failures render dismissible and clear on dismissal. */

import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";

import {
  clientMocks,
  stateMocks,
  flushPromises,
  resetPlannerViewState,
} from "./ClassroomPlannerView.test-support";
import ClassroomPlannerView from "./ClassroomPlannerView.vue";
import { useClassroomPlannerOverviewStore } from "./classroomPlannerOverviewStore";

describe("ClassroomPlannerView: action error", () => {
  beforeEach(resetPlannerViewState);

  it("announces the action error and clears it on dismissal, then shows a new error", async () => {
    clientMocks.apiGet.mockResolvedValue([]);
    stateMocks.plannerState.getResumableDraft.mockResolvedValue(null);

    const pinia = createPinia();
    setActivePinia(pinia);
    const overviewStore = useClassroomPlannerOverviewStore();

    const wrapper = mount(ClassroomPlannerView, {
      global: {
        plugins: [pinia],
        stubs: {
          CreateRosterModal: true,
          CreateRoomTemplateModal: true,
          PlannerClassWorkspace: true,
          PlannerWorkspaceShell: true,
        },
      },
    });
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);

    overviewStore.plannerActionError = "Kunde inte öppna grupperingen just nu.";
    await flushPromises();

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toContain("Kunde inte öppna grupperingen just nu.");

    await alert.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(overviewStore.plannerActionError).toBeNull();

    overviewStore.plannerActionError = "Kunde inte spara utkastet.";
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toContain("Kunde inte spara utkastet.");
    wrapper.unmount();
  });
});
