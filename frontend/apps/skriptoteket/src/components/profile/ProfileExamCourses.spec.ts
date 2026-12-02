import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, expect, it, vi } from "vitest";

import { getExamCourseCatalog, type ExamCourse } from "../../api/examWorkspace";

const { updateExamCourses, success, failure } = vi.hoisted(() => ({
  updateExamCourses: vi.fn(), success: vi.fn(), failure: vi.fn(),
}));
vi.mock("../../api/examWorkspace", () => ({ getExamCourseCatalog: vi.fn() }));
vi.mock("../../composables/useProfile", () => ({
  EXAM_COURSE_SCHOOL_FORMS: ["gymnasiet", "grundskolan"],
  useProfile: () => ({ updateExamCourses }),
}));
vi.mock("../../composables/useToast", () => ({ useToast: () => ({ success, failure }) }));

const COURSES: ExamCourse[] = [
  { key: "ENGENG05", code: "ENGENG05", name: "Engelska 5", school_form: "gymnasiet", reform: "GY11", subject_code: "ENG", subject_name: "Engelska" },
  { key: "SVESVE01", code: "SVESVE01", name: "Svenska 1", school_form: "gymnasiet", reform: "GY11", subject_code: "SVE", subject_name: "Svenska" },
  { key: "GRGRMAT01/7-9", code: "GRGRMAT01", name: "Matematik, åk 7–9", school_form: "grundskolan", subject_code: "GRGRMAT01", subject_name: "Matematik", year_band: "7-9", year_band_label: "åk 7–9" },
];

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  const { createPinia, setActivePinia } = await import("pinia");
  setActivePinia(createPinia());
  const { useAuthStore } = await import("../../stores/auth");
  useAuthStore().user = {
    id: "f13c4ea9-8247-47e9-b212-c047714c1648", email: "teacher@example.test",
    role: "user", auth_provider: "huleedu",
  };
  vi.mocked(getExamCourseCatalog).mockResolvedValue({
    courses: COURSES, generated_at: "2026-10-17", registered_course_keys: [],
  });
  updateExamCourses.mockImplementation(async (payload: { school_forms: string[]; course_keys: string[] }) => ({
    user: {
      id: "f13c4ea9-8247-47e9-b212-c047714c1648", email: "teacher@example.test",
      role: "user", auth_provider: "huleedu", is_active: true, email_verified: true,
      failed_login_attempts: 0, created_at: "2026-10-17T10:00:00Z", updated_at: "2026-10-17T10:00:00Z",
    },
    profile: {
      user_id: "f13c4ea9-8247-47e9-b212-c047714c1648", locale: "sv-SE",
      created_at: "2026-10-17T10:00:00Z", updated_at: "2026-10-17T10:00:00Z",
      exam_courses: { school_forms: [...payload.school_forms], course_keys: [...payload.course_keys] },
    },
  }));
});

async function mountCourses(examCourses: { school_forms: ("gymnasiet" | "grundskolan")[]; course_keys: string[] }) {
  const { default: ProfileExamCourses } = await import("./ProfileExamCourses.vue");
  const wrapper = mount(ProfileExamCourses, { props: { examCourses } });
  await flushPromises();
  return wrapper;
}

async function choose(wrapper: Awaited<ReturnType<typeof mountCourses>>, query: string) {
  const picker = wrapper.get('[role="combobox"]');
  await picker.trigger("focus");
  await picker.setValue(query);
  await wrapper.get('[role="option"]').trigger("click");
}

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

it("adds a chosen course at once, clears the search box and saves without a second step", async () => {
  const wrapper = await mountCourses({ school_forms: [], course_keys: [] });

  expect(wrapper.find('[aria-label="Lägg till kurs"]').exists()).toBe(false);
  expect(wrapper.find('[data-test="profile-courses-save"]').exists()).toBe(false);
  await choose(wrapper, "Svenska 1");
  await flushPromises();

  const rows = wrapper.findAll("ol li");
  expect(rows).toHaveLength(1);
  expect(rows[0]!.text()).toContain("Svenska 1");
  expect(rows[0]!.text()).toContain("SVESVE01");
  expect((wrapper.get('[role="combobox"]').element as HTMLInputElement).value).toBe("");
  expect(updateExamCourses).toHaveBeenCalledTimes(1);
  expect(updateExamCourses).toHaveBeenCalledWith({ school_forms: [], course_keys: ["SVESVE01"] });
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toBe("Sparat");
  expect(success).not.toHaveBeenCalled();
  expect(failure).not.toHaveBeenCalled();
  expect(wrapper.emitted("profileUpdated")).toBeUndefined();

  await choose(wrapper, "åk 7-9");
  await flushPromises();
  await wrapper.get('[data-test="profile-school-form-grundskolan"] input').setValue(true);
  await flushPromises();
  await wrapper.get('[data-test="profile-school-form-gymnasiet"] input').setValue(true);
  await flushPromises();
  await wrapper.get('[aria-label="Ta bort Svenska 1"]').trigger("click");
  await flushPromises();

  expect(updateExamCourses).toHaveBeenCalledTimes(5);
  expect(updateExamCourses).toHaveBeenLastCalledWith({
    school_forms: ["gymnasiet", "grundskolan"], course_keys: ["GRGRMAT01/7-9"],
  });
  expect(wrapper.findAll("ol li").map((row) => row.text())).toEqual([
    expect.stringContaining("Matematik, åk 7–9"),
  ]);
  expect(success).not.toHaveBeenCalled();
  const { searchCourses } = await import("../../views/apps/exam-workspace/useExamCourseCatalog");
  expect(searchCourses(COURSES, "", 1)[0]?.key).toBe("GRGRMAT01/7-9");
  wrapper.unmount();
});

it("ignores a course that is already listed and sends no save for it", async () => {
  const wrapper = await mountCourses({ school_forms: ["gymnasiet"], course_keys: ["SVESVE01"] });

  await choose(wrapper, "Svenska 1");
  await flushPromises();

  expect(wrapper.findAll("ol li")).toHaveLength(1);
  expect(updateExamCourses).not.toHaveBeenCalled();
  expect((wrapper.get('[role="combobox"]').element as HTMLInputElement).value).toBe("");
  wrapper.unmount();
});

it("restores the last saved list and school forms and shows a failed save with retry", async () => {
  const wrapper = await mountCourses({ school_forms: ["gymnasiet"], course_keys: ["SVESVE01"] });
  const failing = deferred();
  updateExamCourses.mockImplementationOnce(() => failing.promise);

  await wrapper.get('[aria-label="Ta bort Svenska 1"]').trigger("click");
  expect(wrapper.findAll("ol li")).toHaveLength(0);
  failing.reject(new Error("Network unavailable"));
  await flushPromises();

  expect(wrapper.findAll("ol li").map((row) => row.text())).toEqual([expect.stringContaining("Svenska 1")]);
  expect((wrapper.get('[data-test="profile-school-form-gymnasiet"] input').element as HTMLInputElement).checked).toBe(true);
  expect(failure).not.toHaveBeenCalled();
  expect(success).not.toHaveBeenCalled();
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toContain("Inte sparat");
  const failedNotice = wrapper.get('[data-save-status="failed"]');
  expect(failedNotice.text()).toContain("Försök spara igen");

  await failedNotice.get('[data-ui="system-message-action"]').trigger("click");
  await flushPromises();
  expect(updateExamCourses).toHaveBeenCalledTimes(2);
  expect(updateExamCourses).toHaveBeenNthCalledWith(2, { school_forms: ["gymnasiet"], course_keys: [] });
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toBe("Sparat");
  expect(wrapper.find('[data-save-status="failed"]').exists()).toBe(false);
  expect(wrapper.findAll("ol li")).toHaveLength(0);
  expect(wrapper.find('[data-test="profile-course-SVESVE01"]').exists()).toBe(false);
  expect(failure).not.toHaveBeenCalled();
  wrapper.unmount();
});

it("replaces the failed retry target when a new edit fails", async () => {
  const wrapper = await mountCourses({ school_forms: ["gymnasiet"], course_keys: ["SVESVE01"] });
  updateExamCourses.mockRejectedValueOnce(new Error("Network unavailable"));

  await wrapper.get('[aria-label="Ta bort Svenska 1"]').trigger("click");
  await flushPromises();
  expect(wrapper.find('[data-save-status="failed"]').exists()).toBe(true);
  expect(updateExamCourses).toHaveBeenCalledTimes(1);
  expect(updateExamCourses).toHaveBeenNthCalledWith(1, { school_forms: ["gymnasiet"], course_keys: [] });

  updateExamCourses.mockRejectedValueOnce(new Error("Network unavailable"));
  await wrapper.get('[data-test="profile-school-form-gymnasiet"] input').setValue(false);
  await flushPromises();

  expect(updateExamCourses).toHaveBeenCalledTimes(2);
  expect(updateExamCourses).toHaveBeenNthCalledWith(2, { school_forms: [], course_keys: ["SVESVE01"] });
  expect(wrapper.find('[data-save-status="failed"]').exists()).toBe(true);

  await wrapper.get('[data-save-status="failed"]').get('[data-ui="system-message-action"]').trigger("click");
  await flushPromises();

  expect(updateExamCourses).toHaveBeenCalledTimes(3);
  expect(updateExamCourses).toHaveBeenNthCalledWith(3, { school_forms: [], course_keys: ["SVESVE01"] });
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toBe("Sparat");
  expect(wrapper.find('[data-save-status="failed"]').exists()).toBe(false);
  expect(wrapper.findAll("ol li").map((row) => row.text())).toEqual([expect.stringContaining("Svenska 1")]);
  expect((wrapper.get('[data-test="profile-school-form-gymnasiet"] input').element as HTMLInputElement).checked).toBe(false);
  wrapper.unmount();
});

it("offers no retry when the save is refused with 422", async () => {
  const { ApiError } = await import("../../api/client");
  const wrapper = await mountCourses({ school_forms: ["gymnasiet"], course_keys: ["SVESVE01"] });
  updateExamCourses.mockRejectedValueOnce(
    new ApiError({ code: "VALIDATION_ERROR", message: "Okänd kurs.", status: 422 }),
  );

  await wrapper.get('[aria-label="Ta bort Svenska 1"]').trigger("click");
  await flushPromises();

  expect(updateExamCourses).toHaveBeenCalledTimes(1);
  expect(wrapper.findAll("ol li").map((row) => row.text())).toEqual([expect.stringContaining("Svenska 1")]);
  expect((wrapper.get('[data-test="profile-school-form-gymnasiet"] input').element as HTMLInputElement).checked).toBe(true);
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toContain("Inte sparat");
  expect(wrapper.find('[data-save-status="failed"]').exists()).toBe(true);
  expect(wrapper.find('[data-ui="system-message-action"]').exists()).toBe(false);
  expect(wrapper.get('[data-save-status="failed"]').text()).not.toContain("Försök spara igen");
  expect(failure).not.toHaveBeenCalled();
  wrapper.unmount();
});

it("waits for a running save, then saves every later change in one request with the latest value", async () => {
  const wrapper = await mountCourses({ school_forms: [], course_keys: ["ENGENG05", "SVESVE01"] });
  const first = deferred();
  const save = updateExamCourses.getMockImplementation()!;
  updateExamCourses.mockImplementationOnce(async (payload) => { await first.promise; return save(payload); });

  await wrapper.get('[aria-label="Ta bort Engelska 5"]').trigger("click");
  await wrapper.get('[aria-label="Ta bort Svenska 1"]').trigger("click");
  await wrapper.get('[data-test="profile-school-form-gymnasiet"] input').setValue(true);
  await flushPromises();
  expect(updateExamCourses).toHaveBeenCalledTimes(1);
  expect(updateExamCourses).toHaveBeenLastCalledWith({ school_forms: [], course_keys: ["SVESVE01"] });
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toBe("Sparar…");

  // A profile reload that lands mid-save must not replace the unsaved changes.
  await wrapper.setProps({ examCourses: { school_forms: [], course_keys: ["ENGENG05", "SVESVE01"] } });
  expect(wrapper.findAll("ol li")).toHaveLength(0);

  first.resolve();
  await flushPromises();
  expect(updateExamCourses).toHaveBeenCalledTimes(2);
  expect(updateExamCourses).toHaveBeenLastCalledWith({ school_forms: ["gymnasiet"], course_keys: [] });
  expect(wrapper.findAll("ol li")).toHaveLength(0);
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toBe("Sparat");
  wrapper.unmount();
});

it("keeps the acknowledged list when a profile reload that started before the save lands after it", async () => {
  const wrapper = await mountCourses({ school_forms: [], course_keys: [] });

  await choose(wrapper, "Svenska 1");
  await flushPromises();
  expect(wrapper.get('[data-test="profile-courses-status"]').text()).toBe("Sparat");

  // The late reload carries the value read before the course was saved.
  await wrapper.setProps({ examCourses: { school_forms: [], course_keys: [] } });
  expect(wrapper.findAll("ol li").map((row) => row.text())).toEqual([expect.stringContaining("Svenska 1")]);

  await wrapper.get('[data-test="profile-school-form-gymnasiet"] input').setValue(true);
  await flushPromises();
  expect(updateExamCourses).toHaveBeenLastCalledWith({ school_forms: ["gymnasiet"], course_keys: ["SVESVE01"] });

  // A failed save after the late reload rolls back to the acknowledged value, not the stale one.
  updateExamCourses.mockRejectedValueOnce(new Error("Network unavailable"));
  await wrapper.get('[aria-label="Ta bort Svenska 1"]').trigger("click");
  await flushPromises();
  expect(wrapper.findAll("ol li").map((row) => row.text())).toEqual([expect.stringContaining("Svenska 1")]);
  wrapper.unmount();
});

it("rolls back changes queued behind a failed save and does not send them", async () => {
  const wrapper = await mountCourses({ school_forms: [], course_keys: ["ENGENG05", "SVESVE01"] });
  const first = deferred();
  updateExamCourses.mockImplementationOnce(() => first.promise);

  await wrapper.get('[aria-label="Ta bort Engelska 5"]').trigger("click");
  await wrapper.get('[aria-label="Ta bort Svenska 1"]').trigger("click");
  first.reject(new Error("Network unavailable"));
  await flushPromises();

  expect(updateExamCourses).toHaveBeenCalledTimes(1);
  expect(wrapper.findAll("ol li")).toHaveLength(2);
  expect(failure).not.toHaveBeenCalled();
  expect(wrapper.find('[data-save-status="failed"]').exists()).toBe(true);
  wrapper.unmount();
});

it("keeps the package-sized remove control non-shrinking beside a long course label", async () => {
  const longName = "Svenska med fördjupning i språk, litteratur och vetenskaplig kommunikation";
  vi.mocked(getExamCourseCatalog).mockResolvedValue({
    courses: [{ ...COURSES[1]!, name: longName }],
    generated_at: "2026-10-17",
    registered_course_keys: ["SVESVE01"],
  });
  const { default: ProfileExamCourses } = await import("./ProfileExamCourses.vue");
  const wrapper = mount(ProfileExamCourses, {
    props: { examCourses: { school_forms: ["gymnasiet"], course_keys: ["SVESVE01"] } },
  });
  await flushPromises();

  expect(wrapper.get("ol li span").text()).toContain(longName);
  const remove = wrapper.get('[data-test="profile-course-remove"]');
  expect(remove.attributes("aria-label")).toBe(`Ta bort ${longName}`);
  expect(remove.classes()).toContain("shrink-0");
  expect(remove.classes()).toEqual(expect.arrayContaining(["h-9", "w-9"]));
  wrapper.unmount();
});

it("shows the catalog load failure and retry loads the catalog again", async () => {
  vi.mocked(getExamCourseCatalog).mockRejectedValueOnce(new Error("offline"));
  const { default: ProfileExamCourses } = await import("./ProfileExamCourses.vue");
  const wrapper = mount(ProfileExamCourses, {
    props: { examCourses: { school_forms: [], course_keys: [] } },
  });
  await flushPromises();

  const failed = wrapper.get('[data-ui="load-failed"]');
  expect(failed.attributes("role")).toBe("alert");
  expect(failed.text()).toContain("Det gick inte att hämta kurserna");
  expect(getExamCourseCatalog).toHaveBeenCalledTimes(1);

  await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
  await flushPromises();

  expect(getExamCourseCatalog).toHaveBeenCalledTimes(2);
  expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
  await choose(wrapper, "Svenska 1");
  await flushPromises();
  expect(wrapper.findAll("ol li")).toHaveLength(1);
  wrapper.unmount();
});
