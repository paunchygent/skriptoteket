<script setup lang="ts">
/**
 * The teacher's own exam courses on the profile page.
 *
 * Records the school forms taught and an ordered list of committed catalog
 * keys. The catalog key is the only stored identity; each row resolves its
 * name, code and school form from the committed catalog. Choosing a course
 * adds it, and every change replaces the whole value at once. Saves run one
 * at a time; a failed save restores the last saved value and keeps the sent
 * value as the retry target.
 */
import { computed, ref, watch } from "vue";

import type { ExamCourse } from "../../api/examWorkspace";
import { isApiError } from "../../api/client";
import type { components } from "../../api/openapi";
import { SupersededAuthSessionError } from "../../stores/auth";
import {
  EXAM_COURSE_SCHOOL_FORMS,
  type ExamCourseSchoolForm,
  useProfile,
} from "../../composables/useProfile";
import ExamCourseCombobox from "../../views/apps/exam-workspace/ExamCourseCombobox.vue";
import { serverExamWorkspaceStore } from "../../views/apps/exam-workspace/examWorkspaceStore";
import { useExamCourseCatalog } from "../../views/apps/exam-workspace/useExamCourseCatalog";
import { UiLoadFailed, UiSaveStatus, type UiSaveStatusKind } from "../ui";
import { UiDenseIconButton, UiGlyph } from "../ui/shared";

type ExamCourses = { school_forms: ExamCourseSchoolForm[]; course_keys: string[] };

const props = defineProps<{
  examCourses: components["schemas"]["ExamCourses"] | null;
}>();

const { updateExamCourses } = useProfile();
const { courses, error: catalogError, courseByKey, setRegisteredCourseKeys } =
  useExamCourseCatalog(serverExamWorkspaceStore.shared);

const schoolFormLabels: Record<ExamCourseSchoolForm, string> = {
  gymnasiet: "Gymnasiet",
  grundskolan: "Grundskolan",
};

const draftSchoolForms = ref<ExamCourseSchoolForm[]>([]);
const draftCourseKeys = ref<string[]>([]);
const saveState = ref<"idle" | "saving" | "saved" | "failed">("idle");
/** The exact value the failed request sent; null when no retry is offered. */
const failedAttempt = ref<ExamCourses | null>(null);
let lastSaved: ExamCourses = { school_forms: [], course_keys: [] };
let isSaving = false;
let hasUnsavedChange = false;
let retryRequested = false;
let hasLocalChange = false;
const isCatalogRetrying = ref(false);

const saveRetryable = computed(() => failedAttempt.value !== null);

const saveKind = computed<UiSaveStatusKind>(() =>
  saveState.value === "idle" ? "none" : saveState.value,
);

const courseRows = computed(() =>
  draftCourseKeys.value.map((key) => {
    const course = courseByKey(key);
    return course === null
      ? { key, name: key, detail: "" }
      : { key, name: course.name, detail: `${course.code} · ${courseDetail(course)}` };
  }),
);

function courseDetail(course: ExamCourse): string {
  return course.school_form === "gymnasiet"
    ? `Gymnasiet ${course.reform ?? ""}`.trim()
    : schoolFormLabels.grundskolan;
}

function applyValue(value: ExamCourses): void {
  draftSchoolForms.value = [...value.school_forms];
  draftCourseKeys.value = [...value.course_keys];
}

function syncFromProfile(): void {
  // This section is the only writer of the value on the page. After its first
  // change it holds the acknowledged value, and a profile reload that started
  // before a save could carry an older one.
  if (hasLocalChange) return;
  lastSaved = {
    school_forms: [...(props.examCourses?.school_forms ?? [])],
    course_keys: [...(props.examCourses?.course_keys ?? [])],
  };
  applyValue(lastSaved);
}

watch(() => props.examCourses, syncFromProfile, { immediate: true });

function toggleSchoolForm(form: ExamCourseSchoolForm): void {
  draftSchoolForms.value = draftSchoolForms.value.includes(form)
    ? draftSchoolForms.value.filter((existing) => existing !== form)
    : [...draftSchoolForms.value, form];
  requestSave();
}

function chooseCourse(key: string | null): void {
  if (key === null || draftCourseKeys.value.includes(key)) return;
  draftCourseKeys.value = [...draftCourseKeys.value, key];
  requestSave();
}

function removeCourse(key: string): void {
  draftCourseKeys.value = draftCourseKeys.value.filter((existing) => existing !== key);
  requestSave();
}

/** Re-runs the catalog fetch after a load failure; the catalog watcher has no retry. */
async function retryCatalogLoad(): Promise<void> {
  if (isCatalogRetrying.value) return;
  isCatalogRetrying.value = true;
  try {
    const response = await serverExamWorkspaceStore.shared.getExamCourseCatalog();
    courses.value = response.courses;
    setRegisteredCourseKeys(response.registered_course_keys);
    catalogError.value = null;
  } catch {
    catalogError.value = "Det gick inte att hämta kurserna. Ladda om sidan och försök igen.";
  } finally {
    isCatalogRetrying.value = false;
  }
}

/** A 4xx HTTP response is a refusal, except transient 408/429; 5xx and
 * network errors can retry. A superseded session cannot retry against the
 * old session. */
function isSaveRetryable(error: unknown): boolean {
  if (error instanceof SupersededAuthSessionError) return false;
  if (isApiError(error)) {
    if (error.status === 408 || error.status === 429) return true;
    if (error.status >= 400 && error.status < 500) return false;
    return true;
  }
  return true;
}

function snapshotDraft(): ExamCourses {
  return {
    school_forms: EXAM_COURSE_SCHOOL_FORMS.filter((form) =>
      draftSchoolForms.value.includes(form),
    ),
    course_keys: [...draftCourseKeys.value],
  };
}

/** Queues a normal edit; a new real edit clears the failed retry target. */
function requestSave(): void {
  hasLocalChange = true;
  failedAttempt.value = null;
  hasUnsavedChange = true;
  void pump();
}

/** Guarded retry of the failed snapshot through the same serial loop. */
function retryFailedSave(): void {
  if (isSaving || failedAttempt.value === null) return;
  retryRequested = true;
  void pump();
}

/**
 * Serial request loop for normal edits and retries. A normal edit sends the
 * current draft; a change made during a save runs after it. A failed normal
 * save discards queued unsent edits, rolls back and keeps the sent value as
 * the retry target. Retry resends its snapshot without touching the visible
 * draft; a newer normal edit keeps its draft and its turn.
 */
async function pump(): Promise<void> {
  if (isSaving) return;
  isSaving = true;
  saveState.value = "saving";
  try {
    while (hasUnsavedChange || retryRequested) {
      if (hasUnsavedChange) {
        hasUnsavedChange = false;
        const value = snapshotDraft();
        try {
          await updateExamCourses(value);
          lastSaved = value;
          setRegisteredCourseKeys(value.course_keys);
          if (!hasUnsavedChange && !retryRequested) {
            saveState.value = "saved";
          }
        } catch (error) {
          hasUnsavedChange = false;
          retryRequested = false;
          applyValue(lastSaved);
          failedAttempt.value = isSaveRetryable(error)
            ? { school_forms: [...value.school_forms], course_keys: [...value.course_keys] }
            : null;
          saveState.value = "failed";
          return;
        }
      } else {
        retryRequested = false;
        const attempt = failedAttempt.value;
        if (attempt === null) {
          continue;
        }
        const payload: ExamCourses = {
          school_forms: [...attempt.school_forms],
          course_keys: [...attempt.course_keys],
        };
        try {
          await updateExamCourses(payload);
          lastSaved = payload;
          setRegisteredCourseKeys(payload.course_keys);
          failedAttempt.value = null;
          if (!hasUnsavedChange && !retryRequested) {
            applyValue(payload);
            saveState.value = "saved";
          }
        } catch (error) {
          if (hasUnsavedChange) {
            continue;
          }
          failedAttempt.value = isSaveRetryable(error) ? payload : null;
          saveState.value = "failed";
          return;
        }
      }
    }
    if (saveState.value === "saving") {
      saveState.value = "saved";
    }
  } finally {
    isSaving = false;
  }
}
</script>

<template>
  <div
    class="space-y-field-gap"
    data-test="profile-exam-courses"
  >
    <UiLoadFailed
      v-if="catalogError"
      :message="catalogError"
      :retry-disabled="isCatalogRetrying"
      data-test="profile-courses-load-failed"
      @retry="retryCatalogLoad"
    />

    <fieldset class="courses-fieldset">
      <legend class="courses-legend">Skolformer</legend>
      <div class="flex flex-wrap gap-x-6 gap-y-2 pt-2">
        <label
          v-for="form in EXAM_COURSE_SCHOOL_FORMS"
          :key="form"
          class="flex cursor-pointer items-center gap-2 text-navy text-field-label"
          :data-test="`profile-school-form-${form}`"
        >
          <input
            type="checkbox"
            class="h-4 w-4 accent-action"
            :checked="draftSchoolForms.includes(form)"
            @change="toggleSchoolForm(form)"
          >
          {{ schoolFormLabels[form] }}
        </label>
      </div>
    </fieldset>

    <div class="flex items-center gap-3">
      <div class="min-w-0 flex-1">
        <ExamCourseCombobox
          :model-value="null"
          :courses="courses"
          input-id="profile-exam-course"
          @update:model-value="chooseCourse"
        />
      </div>
      <UiSaveStatus
        :kind="saveKind"
        :retryable="saveRetryable"
        class="courses-status"
        data-test="profile-courses-status"
        @retry="retryFailedSave"
      />
    </div>

    <ol
      v-if="courseRows.length"
      class="courses-list"
      data-test="profile-course-list"
    >
      <li
        v-for="row in courseRows"
        :key="row.key"
        class="courses-row"
        :data-test="`profile-course-${row.key}`"
      >
        <span
          class="min-w-0 truncate text-navy text-list-item-title"
          :title="row.detail ? `${row.name} · ${row.detail}` : row.name"
        >
          {{ row.name }}<template v-if="row.detail"> · {{ row.detail }}</template>
        </span>
        <!-- -mr-1.5 centres the 36px button's glyph on the 24px section pens above. -->
        <UiDenseIconButton
          :label="`Ta bort ${row.name}`"
          class="-mr-1.5 shrink-0"
          tone="danger"
          data-test="profile-course-remove"
          :aria-label="`Ta bort ${row.name}`"
          title="Ta bort"
          @click="removeCourse(row.key)"
        >
          <UiGlyph
            meaning="delete"
            class="size-(--huleedu-workbench-icon-size)"
          />
        </UiDenseIconButton>
      </li>
    </ol>
    <p
      v-else
      class="text-navy/60 text-supporting"
    >
      Inga kurser tillagda.
    </p>
  </div>
</template>

<style scoped>
.courses-fieldset {
  border: none;
  /* Inline only: the block margin is the section's space-y gap to the search box. */
  margin-inline: 0;
  padding: 0;
}

.courses-legend {
  font-size: var(--huleedu-type-field-label-size);
  font-weight: var(--huleedu-type-field-label-weight);
  text-transform: uppercase;
  letter-spacing: var(--huleedu-tracking-label);
  color: var(--huleedu-navy-70);
}

.courses-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.courses-row {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--huleedu-space-3);
  min-height: 2.25rem;
  border-bottom: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}

.courses-row:last-child {
  border-bottom: none;
}

.courses-status {
  flex-shrink: 0;
  min-width: 4rem;
  max-width: 100%;
}
</style>
