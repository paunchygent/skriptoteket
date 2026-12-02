import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import type { components } from "../../api/openapi";
import ProfileEditPersonal from "./ProfileEditPersonal.vue";

const { updateProfile } = vi.hoisted(() => ({ updateProfile: vi.fn() }));
vi.mock("../../composables/useProfile", () => ({
  useProfile: () => ({ updateProfile }),
}));
vi.mock("../../composables/useToast", () => ({
  useToast: () => ({ success: vi.fn() }),
}));

type UserProfile = components["schemas"]["UserProfile"];

function mountEditor() {
  const profile: UserProfile = {
    user_id: "user-1",
    locale: "sv-SE",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    exam_list_ordering: "course",
    first_name: "",
    last_name: "",
    display_name: null,
  };
  return mount(ProfileEditPersonal, { props: { profile } });
}

describe("ProfileEditPersonal shared feedback", () => {
  it("dismisses the validation error and shows it again on the next submit", async () => {
    const wrapper = mountEditor();

    await wrapper.get("form").trigger("submit");

    const box = wrapper.get('[role="alert"]');
    expect(box.text()).toContain("Förnamn och efternamn krävs.");

    await box.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);

    await wrapper.get("form").trigger("submit");
    expect(wrapper.get('[role="alert"]').text()).toContain("Förnamn och efternamn krävs.");
    wrapper.unmount();
  });
});

describe("ProfileEditPersonal busy save", () => {
  it("shows the shared busy button while saving and restores it after", async () => {
    let resolveSave!: (value: unknown) => void;
    updateProfile.mockImplementationOnce(
      () => new Promise((resolve) => { resolveSave = resolve; }),
    );
    const wrapper = mountEditor();

    await wrapper.get("#edit-first-name").setValue("Anna");
    await wrapper.get("#edit-last-name").setValue("Andersson");
    await wrapper.get("form").trigger("submit");
    await nextTick();

    const busyButton = wrapper.get('[data-ui="dense-action-button"]');
    expect(busyButton.attributes("aria-busy")).toBe("true");
    expect(busyButton.attributes("aria-label")).toBe("Sparar...");
    expect((busyButton.element as HTMLButtonElement).disabled).toBe(true);

    resolveSave({ profile: null });
    await nextTick();
    await nextTick();

    expect(wrapper.find('[data-ui="dense-action-button"][aria-busy="true"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
