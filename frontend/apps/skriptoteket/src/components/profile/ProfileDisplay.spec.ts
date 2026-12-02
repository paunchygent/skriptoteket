import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

const { updateProfile, success, failure } = vi.hoisted(() => ({
  updateProfile: vi.fn(),
  success: vi.fn(),
  failure: vi.fn(),
}));
vi.mock("../../composables/useProfile", () => ({
  EXAM_COURSE_SCHOOL_FORMS: ["gymnasiet", "grundskolan"],
  useProfile: () => ({ updateProfile }),
}));
vi.mock("../../composables/useToast", () => ({
  useToast: () => ({ success, failure }),
}));
vi.mock("../../api/examWorkspace", () => ({ getExamCourseCatalog: vi.fn() }));

import { getExamCourseCatalog } from "../../api/examWorkspace";
import ProfileDisplay from "./ProfileDisplay.vue";

beforeEach(async () => {
  vi.clearAllMocks();
  const { createPinia, setActivePinia } = await import("pinia");
  setActivePinia(createPinia());
  const { useAuthStore } = await import("../../stores/auth");
  useAuthStore().user = {
    id: "f13c4ea9-8247-47e9-b212-c047714c1648", email: "teacher@example.test",
    role: "user", auth_provider: "huleedu",
  };
  vi.mocked(getExamCourseCatalog).mockResolvedValue({
    courses: [], generated_at: "2026-10-17", registered_course_keys: [],
  });
});

function mountDisplay() {
  return mount(ProfileDisplay, {
    props: { profile: null, email: "teacher@example.test" },
  });
}

describe("ProfileDisplay busy save", () => {
  it("shows the shared busy button while saving and restores it after", async () => {
    let resolveSave!: (value: unknown) => void;
    updateProfile.mockImplementationOnce(
      () => new Promise((resolve) => { resolveSave = resolve; }),
    );
    const wrapper = mountDisplay();

    await wrapper.get('button[aria-label="Ändra personlig information"]').trigger("click");
    await wrapper.get('[data-ui="dense-action-button"]').trigger("click");
    await nextTick();

    const busyButton = wrapper.get('[data-ui="dense-action-button"]');
    expect(busyButton.text()).toBe("Spara ändringar");
    expect(busyButton.attributes("aria-busy")).toBe("true");
    expect(busyButton.attributes("aria-label")).toBe("Sparar...");
    expect((busyButton.element as HTMLButtonElement).disabled).toBe(true);

    resolveSave({ profile: null });
    await nextTick();
    await nextTick();

    expect(wrapper.find('[data-ui="dense-action-button"][aria-busy="true"]').exists()).toBe(false);
    expect(success).toHaveBeenCalledWith("Profilen uppdaterades.");
    expect(wrapper.emitted("profileUpdated")).toEqual([[]]);
    wrapper.unmount();
  });
});
