<script setup lang="ts">
/**
 * Exam workspace Provets uppgifter drawer.
 *
 * Domain purpose:
 *   The exam's own facts. The title is part of the exam and saves with
 *   Spara. The file name in Mina filer changes at once with "Byt namn",
 *   without touching the title. The course is chosen from the catalog; it
 *   can be added to the teacher's own courses, a gymnasiet course names its
 *   subject, and without a course the course line the file printed shows.
 *   Centralt innehåll lists the course's central content to tick, with the
 *   questions each part covers; "Föreslå innehåll" lets AI tick it from the
 *   saved exam.
 *
 * Relationships:
 *   - Rendered inside `ExamWorkspaceDrawer` by `ExamWorkspaceView`.
 *   - Course data from `useExamCourseCatalog`; own courses through
 *     `useExamWorkspaceMyCourses`; content through `getExamCourseContent`.
 */

import { computed, nextTick, ref, useId, watch } from "vue";

import type {
  ExamCourseChoice,
  ExamCourseContent,
  ExamWorkspaceDocumentSummary,
  NativeExamDocument,
  NativeExamHeader,
} from "../../../api/examWorkspace";
import { UiDenseActionButton, UiGlyph, SystemMessage, UiLoadFailed } from "../../../components/ui";
import ExamCourseCombobox from "./ExamCourseCombobox.vue";
import { GUEST_AI_SIGN_IN } from "./examWorkspaceGuestCopy";
import { useExamWorkspaceSignIn } from "./examWorkspaceSignIn";
import { useExamCourseCatalog } from "./useExamCourseCatalog";
import { useInjectedExamWorkspaceStore } from "./examWorkspaceStore";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import { useExamWorkspaceMyCourses } from "./useExamWorkspaceMyCourses";
import { PENDING_SAVE_COPY } from "./useExamWorkspaceSaveStatus";
import type { ExamWorkspaceRenameFailure } from "./useExamWorkspaceRename";
import { useExamWorkspaceAiMode } from "./useExamWorkspaceAiMode";
import AiDailyLimitNote from "./AiDailyLimitNote.vue";
import { aiDailyLimitFor } from "../../../composables/aiDailyLimit";

const EXTENSION = ".provdokument.zip";

const props = defineProps<{
  document: NativeExamDocument;
  summary: ExamWorkspaceDocumentSummary;
  renameFile: (fileId: string, stem: string) => Promise<string | null>;
  renameFailure: ExamWorkspaceRenameFailure | null;
  disabled: boolean;
  dirty: boolean;
  contentBusy: boolean;
  /** Said when "Föreslå innehåll" ticked nothing. */
  contentMessage: string | null;
  /** "3" or "4b" for a question id, for the questions a content part covers. */
  questionLabel: (itemId: string) => string | null;
}>();

const emit = defineEmits<{
  "update:title": [title: string];
  "update:course": [course: ExamCourseChoice | null];
  setTags: [tags: NativeExamHeader["tags"]];
  suggestContent: [];
}>();

const id = useId();
const contentLimitNoteId = `${id}-limit-note`;
const store = useInjectedExamWorkspaceStore();
const requestSignIn = useExamWorkspaceSignIn();
/** Guest controls stay enabled and ask for sign-in; every signed-in user's control runs. */
const aiMode = useExamWorkspaceAiMode();
const isGuest = computed(() => aiMode.value === "guest");
/** The door's daily limit disables the content button for the page session. */
const { note: aiDailyLimitNote, reached: limitReached } = aiDailyLimitFor("small");
const { courses, courseByKey, error: catalogError, isLoading: catalogLoading, reloadCatalog } = useExamCourseCatalog(store.shared);
const myCourses = useExamWorkspaceMyCourses(store.shared);

const courseKey = computed(() => props.document.header.course?.key ?? null);
const selectedCourse = computed(() => courseByKey(courseKey.value));

function chooseCourse(key: string | null): void {
  const course = courseByKey(key);
  emit("update:course", course ? { key: course.key, name: course.name } : null);
}

// File name: a separate, immediate rename of the exam's file in Mina filer.
const currentStem = computed(() =>
  props.summary.name.endsWith(EXTENSION) ? props.summary.name.slice(0, -EXTENSION.length) : props.summary.name,
);
const stem = ref(props.renameFailure?.stem ?? currentStem.value);
const renaming = ref(false);
const renameError = computed(() =>
  props.renameFailure?.stem === stem.value ? props.renameFailure.message : null,
);
const { message: renameMessage, dismiss: dismissRename } = useDismissibleMessage(
  () => renameError.value,
);
/** The title guidance, dismissible until the title changes again. */
const { message: titleMessage, dismiss: dismissTitle } = useDismissibleMessage(() =>
  props.document.title.trim() ? null : "missing-title",
);
const canRename = computed(
  () => !props.disabled && !renaming.value && stem.value.trim().length > 0 && stem.value !== currentStem.value,
);
watch(
  () => [props.summary.vault_file_id, props.summary.name],
  () => {
    stem.value = props.renameFailure?.stem ?? currentStem.value;
  },
);
watch(
  () => props.renameFailure,
  (failure) => {
    if (failure) stem.value = failure.stem;
  },
);

async function rename(): Promise<void> {
  if (!canRename.value) return;
  const fileId = props.summary.vault_file_id;
  renaming.value = true;
  try {
    const name = await props.renameFile(fileId, stem.value);
    if (name !== null) {
      stem.value = name.endsWith(EXTENSION) ? name.slice(0, -EXTENSION.length) : name;
    }
  } finally {
    renaming.value = false;
  }
}

// Centralt innehåll for the chosen course.
const content = ref<ExamCourseContent | null>(null);
const contentError = ref(false);

/** Load the central content for the chosen course; the retry calls it again. */
async function loadContent(): Promise<void> {
  const key = courseKey.value;
  content.value = null;
  contentError.value = false;
  const teacher = store.teacher;
  if (!key || !teacher) return;
  try {
    const response = await teacher.getExamCourseContent(key);
    if (courseKey.value === key) content.value = response;
  } catch {
    if (courseKey.value === key) contentError.value = true;
  }
}
watch(
  courseKey,
  () => {
    void loadContent();
  },
  { immediate: true },
);

const tagsById = computed(() => new Map(props.document.header.tags.map((tag) => [tag.id, tag])));
const suggestBlocked = computed(() =>
  !courseKey.value ? "Välj en kurs först." : props.dirty ? PENDING_SAVE_COPY : null,
);

function toggleTag(entryId: string, text: string): void {
  const tags = props.document.header.tags;
  emit(
    "setTags",
    tagsById.value.has(entryId)
      ? tags.filter((tag) => tag.id !== entryId)
      : [...tags, { id: entryId, origin: "teacher", question_ids: [], text }],
  );
}

/**
 * A refused edit leaves the native checkbox flipped while the bound document
 * state is unchanged, so Vue never patches it back. Reset the input to the
 * document state once the parent has had its turn; an accepted edit re-renders
 * from the updated document and this is a no-op.
 */
async function handleToggleTag(event: Event, entryId: string, text: string): Promise<void> {
  toggleTag(entryId, text);
  await nextTick();
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    target.checked = tagsById.value.has(entryId);
  }
}

function handleSuggestContent(): void {
  if (limitReached.value) {
    return;
  }
  if (isGuest.value) {
    requestSignIn(GUEST_AI_SIGN_IN);
    return;
  }
  emit("suggestContent");
}

function cites(entryId: string): string | null {
  const tag = tagsById.value.get(entryId);
  if (!tag || tag.question_ids.length === 0) return null;
  const labels = tag.question_ids.map((itemId) => props.questionLabel(itemId)).filter(Boolean);
  return labels.length > 0 ? `Fråga ${labels.join(", ")}` : null;
}
</script>

<template>
  <section class="sect">
    <h3>
      <label :for="`${id}-title`">Titel</label>
    </h3>
    <input
      :id="`${id}-title`"
      class="xw-input"
      :value="document.title"
      :disabled="disabled"
      :aria-invalid="!document.title.trim() || undefined"
      :aria-describedby="titleMessage ? `${id}-title-guidance` : undefined"
      data-test="exam-workspace-metadata-title"
      @input="emit('update:title', ($event.target as HTMLInputElement).value)"
    >
    <SystemMessage
      v-if="titleMessage"
      :id="`${id}-title-guidance`"
      class="msg"
      tone="failure"
      dismissible
      data-test="exam-workspace-metadata-title-guidance"
      @dismiss="dismissTitle"
    >
      <UiGlyph
        meaning="blocker"
        class="size-(--huleedu-navigation-icon-size)"
      />Skriv en titel innan du exporterar provet.
    </SystemMessage>
  </section>

  <form
    v-if="!isGuest"
    class="sect"
    @submit.prevent="rename"
  >
    <h3>
      <label :for="`${id}-name`">Filnamn i Mina filer</label>
    </h3>
    <div class="sect__row">
      <input
        :id="`${id}-name`"
        v-model="stem"
        class="xw-input"
        :disabled="disabled || renaming"
        :aria-invalid="!!renameError || undefined"
        :aria-describedby="renameMessage ? `${id}-name-error` : undefined"
        data-test="exam-workspace-metadata-name"
      >
      <button
        type="submit"
        class="xw-btn"
        :disabled="!canRename"
        data-test="exam-workspace-metadata-rename"
      >
        Byt namn
      </button>
    </div>
    <SystemMessage
      :id="`${id}-name-error`"
      :model-value="renameMessage"
      class="msg"
      tone="failure"
      dismissible
      data-test="exam-workspace-metadata-name-error"
      @dismiss="dismissRename"
    >
      <UiGlyph
        meaning="blocker"
        class="size-(--huleedu-navigation-icon-size)"
      />{{ renameMessage }}
    </SystemMessage>
  </form>

  <section class="sect">
    <h3>
      <label :for="`${id}-course`">Kurs</label>
    </h3>
    <ExamCourseCombobox
      :model-value="courseKey"
      :courses="courses"
      :disabled="disabled"
      :input-id="`${id}-course`"
      :hint="document.header.course_hint"
      @update:model-value="chooseCourse"
    />
    <UiLoadFailed
      v-if="catalogError"
      :message="catalogError"
      :retry-disabled="catalogLoading"
      data-test="exam-workspace-course-catalog-error"
      @retry="reloadCatalog"
    />
    <div
      v-if="selectedCourse"
      class="coursefoot"
    >
      <span
        v-if="myCourses.isMine(selectedCourse.key)"
        class="xw-okline"
        data-test="exam-workspace-course-mine"
      ><UiGlyph
        meaning="completed"
        class="size-(--huleedu-workbench-icon-size)"
      />I mina kurser</span>
      <button
        v-else
        type="button"
        class="xw-linkbtn"
        :disabled="myCourses.adding.value"
        data-test="exam-workspace-course-add-mine"
        @click="myCourses.addCourse(selectedCourse)"
      >
        <UiGlyph
          meaning="add"
          class="size-(--huleedu-workbench-icon-size)"
        />Lägg till i mina kurser
      </button>
      <span
        v-if="selectedCourse.school_form === 'gymnasiet'"
        class="xw-okline"
        data-test="exam-workspace-metadata-subject"
      >Ämne: {{ selectedCourse.subject_name }}</span>
    </div>
    <p
      v-else-if="document.header.course_hint"
      class="xw-hint"
      data-test="exam-workspace-course-hint"
    >
      <UiGlyph
        meaning="document"
        class="size-(--huleedu-workbench-icon-size)"
      />Kursrad i dokumentet: {{ document.header.course_hint }}
    </p>
  </section>

  <section
    class="sect"
    data-test="exam-workspace-content"
  >
    <h3>
      <span class="xw-grow">Centralt innehåll</span>
      <UiDenseActionButton
        label="Föreslå innehåll"
        :busy="contentBusy"
        :disabled="isGuest ? disabled : (!content || contentBusy || suggestBlocked !== null || disabled || limitReached)"
        :title="limitReached ? (aiDailyLimitNote ?? undefined) : suggestBlocked ?? undefined"
        :aria-describedby="limitReached ? contentLimitNoteId : undefined"
        data-test="exam-workspace-content-suggest"
        @click="handleSuggestContent"
      >
        <template #leading>
          <UiGlyph
            meaning="ai-assist"
            class="size-(--huleedu-workbench-icon-size)"
          />
        </template>
      </UiDenseActionButton>
    </h3>
    <AiDailyLimitNote
      v-if="limitReached"
      :id="contentLimitNoteId"
    />
    <p
      v-if="!courseKey"
      class="xw-hint"
    >
      <UiGlyph
        meaning="info"
        class="size-(--huleedu-workbench-icon-size)"
      />Välj en kurs för att se kursens centrala innehåll.
    </p>
    <UiLoadFailed
      v-else-if="contentError"
      message="Kursens centrala innehåll kunde inte hämtas."
      data-test="exam-workspace-content-error"
      @retry="loadContent"
    />
    <template v-else-if="content">
      <p
        v-if="suggestBlocked && courseKey"
        class="xw-hint"
      >
        <UiGlyph
          meaning="info"
          class="size-(--huleedu-workbench-icon-size)"
        />{{ suggestBlocked }}
      </p>
      <p
        v-if="contentMessage"
        class="xw-hint"
        role="status"
        data-test="exam-workspace-content-message"
      >
        <UiGlyph
          meaning="info"
          class="size-(--huleedu-workbench-icon-size)"
        />{{ contentMessage }}
      </p>
      <div
        class="checklist"
        :class="{ 'checklist--busy': contentBusy }"
        role="group"
        aria-label="Centralt innehåll"
      >
        <label
          v-for="entry in content.items"
          :key="entry.id"
          class="cl"
        >
          <input
            type="checkbox"
            class="cl__box"
            :checked="tagsById.has(entry.id)"
            :disabled="disabled || contentBusy"
            :data-test="`exam-workspace-content-${entry.id}`"
            @change="handleToggleTag($event, entry.id, entry.text)"
          >
          <span>
            {{ entry.text }}
            <span
              v-if="cites(entry.id)"
              class="cl__cites"
            ><UiGlyph
              v-if="tagsById.get(entry.id)?.origin === 'suggested'"
              meaning="ai-assist"
              class="xw-ai size-(--huleedu-workbench-icon-size)"
            />{{ cites(entry.id) }}</span>
          </span>
        </label>
      </div>
    </template>
  </section>
</template>

<style scoped>
.sect h3 {
  display: flex; align-items: center; gap: var(--huleedu-space-2); min-height: 28px; margin: 0 0 var(--huleedu-space-2-5);
  font-size: var(--huleedu-type-field-label-size); font-weight: var(--huleedu-type-field-label-weight);
}
.sect__row { display: flex; gap: var(--huleedu-space-2); }
.sect__row .xw-input { flex: 1; min-width: 0; }
.msg { margin: var(--huleedu-space-1-5) 0 0; }
.coursefoot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--huleedu-space-3); margin-top: var(--huleedu-space-1-5); }
.checklist { border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-panel-radius); background: var(--huleedu-surface-content); }
.checklist--busy { opacity: 0.5; }
.cl {
  display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: var(--huleedu-space-3); cursor: pointer;
  padding: var(--huleedu-space-2-5) var(--huleedu-space-3); border-top: var(--huleedu-border-width) solid var(--huleedu-surface-divider); font-size: var(--huleedu-type-list-item-title-size); font-weight: var(--huleedu-type-list-item-title-weight); line-height: var(--huleedu-type-list-item-title-leading);
}
.cl:first-child { border-top: 0; }
.cl__box { width: 18px; height: 18px; margin: var(--huleedu-space-0-5) 0 0; accent-color: var(--huleedu-action); }
.cl__cites { display: flex; align-items: center; gap: var(--huleedu-space-1-5); margin-top: var(--huleedu-space-0-5); font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); color: var(--huleedu-navy-60); }
</style>
