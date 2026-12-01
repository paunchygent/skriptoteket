import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

import type { components } from "../../api/openapi";
import ProfileEditPersonal from "./ProfileEditPersonal.vue";

vi.mock("../../composables/useProfile", () => ({
  useProfile: () => ({ updateProfile: vi.fn() }),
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
