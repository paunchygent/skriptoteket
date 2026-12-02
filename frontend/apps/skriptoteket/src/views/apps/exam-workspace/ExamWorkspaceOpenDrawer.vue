<script setup lang="ts">
/**
 * Exam workspace Öppna drawer.
 *
 * Domain purpose:
 *   Import an exam from Word (.docx), PDF (.pdf), DigiExam (.dxe) or QTI (.zip),
 *   optionally for a course, and open a saved exam. While the file uploads or a
 *   conversion runs, its status replaces the drop zone; finished questions can
 *   be edited at once. The saved exams group by course (the teacher's own
 *   courses first) or list newest first, and the teacher's choice is kept in the profile.
 *   The open exam is marked "Öppet" with its import notes and the files it
 *   saved in Mina filer this session. Import and opening wait while the open
 *   exam has unsaved changes.
 *
 * Relationships:
 *   - Rendered inside `ExamWorkspaceDrawer` by `ExamWorkspaceView`, which
 *     validates files and runs every emitted intent.
 */

import { computed, onMounted, ref, watch } from "vue";

import type {
  ExamListOrdering,
  ExamWorkspaceConversionStatus as ConversionStatusState,
  ExamWorkspaceDocumentSummary,
} from "../../../api/examWorkspace";
import { UiGlyph, SystemMessage, UiLoadFailed } from "../../../components/ui";
import { useToast } from "../../../composables/useToast";
import ExamCourseCombobox from "./ExamCourseCombobox.vue";
import ExamWorkspaceConversionStatus from "./ExamWorkspaceConversionStatus.vue";
import { examWorkspaceOpenGroups } from "./examWorkspaceOpenGroups";
import ExamWorkspaceUnreadableFiles from "./ExamWorkspaceUnreadableFiles.vue";
import { GUEST_IMPORT_SIGN_IN } from "./examWorkspaceGuestCopy";
import { useExamWorkspaceSignIn } from "./examWorkspaceSignIn";
import { examWorkspaceDocumentLabel, examWorkspaceSavedAtLabel } from "./examWorkspaceRows";
import { examWorkspaceSameNameCounts } from "./examWorkspaceSavedDocuments";
import { isGuestImportFile, useExamWorkspaceOpenBlocking } from "./useExamWorkspaceOpenBlocking";
import { aiDailyLimitFor } from "../../../composables/aiDailyLimit";
import { useExamCourseCatalog } from "./useExamCourseCatalog";
import { useInjectedExamWorkspaceStore } from "./examWorkspaceStore";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";

const props = defineProps<{
  documents: ExamWorkspaceDocumentSummary[];
  currentLineageId: string | null;
  ordering: ExamListOrdering;
  /** No import now: busy, or the open exam has unsaved changes (one rule, also gating drops). */
  importBlocked: boolean;
  isBusy: boolean;
  /**
   * True while an operation other than the drawer's own import or conversion
   * blocks opening; the busy hint names only this, never the drawer's own work.
   */
  isOpenBlockedByOtherOperation: boolean;
  isDirty: boolean;
  /** The one save status: `saving` while an edit is not yet stored, `unsaved` with the reason when it reads Inte sparat. */
  saveState: "saving" | "saved" | "unsaved";
  /** The save status's own reason while `saveState` is `unsaved`; null otherwise. */
  saveDetail: string | null;
  sourceFileError: string | null;
  conversionMessage: string | null;
  /** Time in the current import phase as m:ss; null when no phase is known. */
  conversionElapsed: string | null;
  conversionError: string | null;
  conversionProgress: { received: number; total: number } | null;
  isConverting: boolean;
  /** The import request is pending and no status exists yet: the upload wait. */
  isImporting: boolean;
  /** The conversion's current phase; null while no status names one. */
  conversionPhase?: ConversionStatusState["phase"];
  notes: string[];
  /** The formats the open exam saved in Mina filer this session, e.g. "QTI". */
  currentExports: string[];
  /** Importera in the header asked for the file picker; acted on once, then reported as consumed. */
  importPickPending?: boolean;
}>();

const emit = defineEmits<{
  selectFile: [file: File, courseKey: string | null];
  dropFiles: [files: File[], courseKey: string | null];
  open: [lineageId: string];
  setOrdering: [ordering: ExamListOrdering];
  retryConversion: [];
  importPickConsumed: [];
}>();

const store = useInjectedExamWorkspaceStore();
const requestSignIn = useExamWorkspaceSignIn();
const { courses, courseByKey, registeredCourseKeys, error: courseCatalogError, isLoading: courseCatalogLoading, reloadCatalog: reloadCourseCatalog } = useExamCourseCatalog(store.shared);
/** Guest import stays visible and asks for sign-in; every signed-in user may import Word and PDF. */
const isGuest = computed(() => store.teacher === null);
/** PDF import is the Word import path: it shows wherever the Word import shows. */
/** The door's daily limit stops Word imports for the page session; DigiExam and QTI stay open. */
const { note: aiDailyLimitNote, reached: limitReached } = aiDailyLimitFor("small");
const showWordImport = computed(() => !limitReached.value);
const courseKey = ref<string | null>(null);
const dragOver = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const groups = computed(() =>
  examWorkspaceOpenGroups(
    props.documents,
    props.ordering,
    registeredCourseKeys.value,
    (key) => courseByKey(key)?.name ?? null,
  ),
);
const sameName = computed(() => examWorkspaceSameNameCounts(props.documents));
const { openBlocked, blockedReason } = useExamWorkspaceOpenBlocking({
  isBusy: () => props.isBusy,
  isDirty: () => props.isDirty,
  saveDetail: () => props.saveDetail,
  saveState: () => props.saveState,
  isOpenBlockedByOtherOperation: () => props.isOpenBlockedByOtherOperation,
});
const { message: sourceFileMessage, dismiss: dismissSourceFile } = useDismissibleMessage(
  () => props.sourceFileError,
);
/** Unreadable saved exams reported by the rows below, so the empty hint hides when they exist. */
const unreadableCount = ref(0);
const toast = useToast();

function handlePickFile(): void {
  fileInput.value?.click();
}

/** The header's Importera request: open the picker unless importing is blocked, then report it handled. */
function answerImportPick(): void {
  if (!props.importPickPending) return;
  if (!props.importBlocked) handlePickFile();
  emit("importPickConsumed");
}

// Mounted: the drawer was opened by the request, so the file input exists only now.
// Post flush: the drawer was already open, so the request arrives after its render.
onMounted(answerImportPick);
watch(() => props.importPickPending, answerImportPick, { flush: "post" });

function handleFileInput(event: Event): void {
  if (!(event.target instanceof HTMLInputElement)) return;
  const input = event.target;
  const [file] = Array.from(input.files ?? []);
  if (file) {
    if (isGuest.value && !isGuestImportFile(file)) {
      requestSignIn(GUEST_IMPORT_SIGN_IN);
    } else {
      emit("selectFile", file, courseKey.value);
    }
  }
  input.value = "";
}

function handleDrop(event: DragEvent): void {
  dragOver.value = false;
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (isGuest.value) {
    if (files.length === 0) {
      return;
    }
    if (files.every(isGuestImportFile)) {
      emit("dropFiles", files, courseKey.value);
    } else {
      requestSignIn(GUEST_IMPORT_SIGN_IN);
    }
    return;
  }
  emit("dropFiles", files, courseKey.value);
}

function openEntry(entry: ExamWorkspaceDocumentSummary): void {
  if (entry.lineage_id === props.currentLineageId) {
    return;
  }
  if (openBlocked.value) {
    if (blockedReason.value !== null) {
      toast.failure(blockedReason.value);
    }
    return;
  }
  emit("open", entry.lineage_id);
}
</script>

<template>
  <section
    class="sect"
    data-test="exam-workspace-files-source"
  >
    <h3>Importera prov</h3>
    <template v-if="!isGuest">
      <label
        class="xw-label sect__first"
        for="exam-workspace-import-course"
      >Kurs (valfritt)</label>
      <ExamCourseCombobox
        v-model="courseKey"
        input-id="exam-workspace-import-course"
        :courses="courses"
        :disabled="importBlocked"
      />
    </template>
    <UiLoadFailed
      v-if="courseCatalogError"
      :message="courseCatalogError"
      :retry-disabled="courseCatalogLoading"
      data-test="exam-workspace-import-catalog-error"
      @retry="reloadCourseCatalog"
    />
    <ExamWorkspaceConversionStatus
      v-if="conversionMessage"
      :message="conversionMessage"
      :elapsed="conversionElapsed"
      :error="conversionError"
      :progress="conversionProgress"
      :is-converting="isConverting"
      :is-importing="isImporting"
      :phase="conversionPhase ?? null"
      @retry="emit('retryConversion')"
    />
    <div
      v-if="!isConverting && !isImporting"
      class="drop"
      :class="{ 'drop--over': dragOver && !importBlocked, 'drop--off': importBlocked }"
      data-test="exam-workspace-drop-zone"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop.prevent="handleDrop"
    >
      <UiGlyph
        meaning="upload"
        :size="32"
        class="drop__glyph"
      />
      <b class="drop__title">Provfil</b>
      <span class="drop__formats">
        <span
          v-if="showWordImport"
          class="drop__format"
        >Word (.docx)</span>
        <span
          v-if="showWordImport"
          class="drop__format"
        >PDF (.pdf)</span>
        <span class="drop__format">DigiExam (.dxe)</span>
        <span class="drop__format">QTI (.zip)</span>
      </span>
      <input
        ref="fileInput"
        class="drop__input"
        type="file"
        :accept="showWordImport ? '.docx,.pdf,.dxe,.zip' : '.dxe,.zip'"
        :disabled="importBlocked"
        tabindex="-1"
        aria-hidden="true"
        data-test="exam-workspace-source-file-input"
        @change="handleFileInput"
      >
      <button
        type="button"
        class="xw-btn"
        :disabled="importBlocked"
        data-test="exam-workspace-pick-file"
        @click="handlePickFile"
      >
        <UiGlyph
          meaning="upload"
          class="size-(--huleedu-workbench-icon-size)"
        />Välj provfil
      </button>
      <small>eller dra hit filen</small>
      <small
        v-if="limitReached && !isGuest"
        class="xw-muted"
        data-test="ai-daily-limit-note"
      >{{ aiDailyLimitNote }}</small>
    </div>
    <SystemMessage
      :model-value="sourceFileMessage"
      class="conv-msg"
      tone="failure"
      dismissible
      data-test="exam-workspace-source-file-error"
      @dismiss="dismissSourceFile"
    >
      <UiGlyph
        meaning="blocker"
        class="size-(--huleedu-navigation-icon-size)"
      />{{ sourceFileMessage }}
    </SystemMessage>
    <p
      v-if="!sourceFileMessage && blockedReason"
      class="xw-hint"
      data-test="exam-workspace-open-dirty-hint"
    >
      <UiGlyph
        meaning="info"
        class="size-(--huleedu-workbench-icon-size)"
      />{{ blockedReason }}
    </p>
  </section>

  <section
    v-if="!isGuest"
    class="sect"
    data-test="exam-workspace-saved-documents"
  >
    <h3>
      <span class="xw-grow">Prov</span>
      <span
        class="xw-seg"
        role="group"
        aria-label="Ordning"
      >
        <button
          type="button"
          :aria-pressed="ordering === 'course'"
          data-test="exam-workspace-ordering-course"
          @click="ordering !== 'course' && emit('setOrdering', 'course')"
        >Per kurs</button>
        <button
          type="button"
          :aria-pressed="ordering === 'newest'"
          data-test="exam-workspace-ordering-newest"
          @click="ordering !== 'newest' && emit('setOrdering', 'newest')"
        >Senaste</button>
      </span>
    </h3>
    <p
      v-if="groups.length === 0 && unreadableCount === 0"
      class="xw-hint"
    >
      Inga sparade prov ännu.
    </p>
    <div
      v-for="group in groups"
      :key="group.courseKey ?? group.heading ?? 'all'"
      class="egroup"
    >
      <h4 v-if="group.heading">
        {{ group.heading }}<span
          v-if="group.courseKey"
          class="egroup__code"
        >{{ group.courseKey }}</span>
      </h4>
      <div class="files">
        <div
          v-for="entry in group.documents"
          :key="entry.lineage_id"
          class="file"
          :class="{ 'file--current': entry.lineage_id === currentLineageId }"
          role="button"
          tabindex="0"
          :aria-disabled="(entry.lineage_id !== currentLineageId && openBlocked) || undefined"
          :aria-current="entry.lineage_id === currentLineageId || undefined"
          :title="entry.lineage_id !== currentLineageId && openBlocked && blockedReason !== null ? blockedReason : undefined"
          :data-test="`exam-workspace-open-${entry.lineage_id}`"
          @click="openEntry(entry)"
          @keydown.enter.prevent="openEntry(entry)"
          @keydown.space.prevent="openEntry(entry)"
        >
          <UiGlyph
            meaning="document"
            class="size-(--huleedu-workbench-icon-size)"
          />
          <span class="file__body">
            <span class="file__title">{{ entry.title || examWorkspaceDocumentLabel(entry.name) }}</span>
            <span class="file__meta">
              <span>{{ examWorkspaceDocumentLabel(entry.name) }}</span>
              <span>Sparad {{ examWorkspaceSavedAtLabel(entry.saved_at) }}</span>
              <span v-if="sameName[entry.lineage_id]">{{ sameName[entry.lineage_id] }}</span>
              <template v-if="entry.lineage_id === currentLineageId">
                <span
                  v-for="format in currentExports"
                  :key="format"
                  class="xw-chip"
                  :title="`${format} i Mina filer`"
                ><UiGlyph
                  meaning="save-to-files"
                  class="size-(--huleedu-workbench-icon-size)"
                />{{ format }}</span>
              </template>
            </span>
            <ul
              v-if="entry.lineage_id === currentLineageId && notes.length > 0"
              class="file__notes"
              data-test="exam-workspace-notes"
            >
              <li
                v-for="note in notes"
                :key="note"
              >
                <UiGlyph
                  meaning="info"
                  class="size-(--huleedu-workbench-icon-size)"
                /><span>{{ note }}</span>
              </li>
            </ul>
          </span>
          <span
            v-if="entry.lineage_id === currentLineageId"
            class="file__tag"
          >Öppet</span>
          <span v-else />
        </div>
      </div>
    </div>
    <ExamWorkspaceUnreadableFiles @count="unreadableCount = $event" />
  </section>
</template>

<style scoped>
.sect h3 {
  display: flex; align-items: center; gap: var(--huleedu-space-2); min-height: 28px; margin: 0 0 var(--huleedu-space-2-5);
  font-size: var(--huleedu-type-section-title-size); font-weight: var(--huleedu-type-section-title-weight); line-height: var(--huleedu-type-title-leading);
}
.sect .sect__first { margin-top: 0; }
.conv-msg { margin: var(--huleedu-space-1-5) 0 0; }
.sect > * + .prog, .sect > * + .drop { margin-top: var(--huleedu-space-3); }
.drop {
  display: flex; flex-direction: column; align-items: center; gap: var(--huleedu-space-2); padding: var(--huleedu-space-5) var(--huleedu-space-3);
  border: var(--huleedu-border-width) dashed var(--huleedu-navy-30); border-radius: var(--huleedu-panel-radius); background: var(--huleedu-surface-content);
  text-align: center;
}
.drop--over { border-color: var(--huleedu-action); background: var(--huleedu-action-05); }
.drop--off { opacity: 0.55; }
.drop__glyph { color: var(--huleedu-navy-40); }
.drop__title { font-size: var(--huleedu-type-nested-title-size); font-weight: var(--huleedu-type-nested-title-weight); line-height: var(--huleedu-type-title-leading); }
.drop__formats { display: flex; flex-wrap: nowrap; gap: var(--huleedu-space-2); }
.drop__format { font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); font-family: var(--huleedu-font-mono); color: var(--huleedu-navy-70); white-space: nowrap; }
.drop__input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.drop small { color: var(--huleedu-navy-60); font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); }
.egroup + .egroup { margin-top: var(--huleedu-section-gap); }
.egroup h4 {
  display: flex; gap: var(--huleedu-space-2); margin: 0 0 var(--huleedu-space-1-5);
  font-size: var(--huleedu-type-caps-label-size); font-weight: var(--huleedu-type-caps-label-weight); line-height: var(--huleedu-type-caps-label-leading); letter-spacing: var(--huleedu-type-caps-label-tracking); text-transform: var(--huleedu-type-caps-label-transform); color: var(--huleedu-navy-70);
}
.egroup__code { font-family: var(--huleedu-font-mono); font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); color: var(--huleedu-navy-60); }
.files { overflow: hidden; border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-panel-radius); background: var(--huleedu-surface-content); }
.file {
  display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; align-items: start; gap: var(--huleedu-space-3);
  padding: var(--huleedu-space-2-5) var(--huleedu-space-3); border-top: var(--huleedu-border-width) solid var(--huleedu-surface-divider); cursor: pointer;
}
.file:first-child { border-top: 0; }
.file:focus-visible { outline: var(--huleedu-border-width-2) solid var(--huleedu-action-40); outline-offset: calc(var(--huleedu-space-0-5) * -1); }
.file > svg { margin-top: var(--huleedu-space-0-5); color: var(--huleedu-navy-60); }
.file--current { background: var(--huleedu-action-05); box-shadow: inset var(--huleedu-selected-marker-width) 0 0 var(--huleedu-action); cursor: default; }
.file[aria-disabled="true"] { cursor: not-allowed; }
.file[aria-disabled="true"] .file__title { color: var(--huleedu-navy-50); }
.file__body { min-width: 0; }
.file__title { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--huleedu-type-list-item-title-size); font-weight: var(--huleedu-type-list-item-title-weight); line-height: var(--huleedu-type-list-item-title-leading); }
.file__meta {
  display: flex; flex-wrap: wrap; align-items: center; gap: var(--huleedu-space-1-5); margin-top: var(--huleedu-space-1);
  font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); color: var(--huleedu-navy-60);
}
.file__notes { display: grid; gap: var(--huleedu-space-0-5); margin: var(--huleedu-space-1-5) 0 0; padding: 0; list-style: none; font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); color: var(--huleedu-navy-70); }
.file__notes li { display: flex; gap: var(--huleedu-space-1-5); }
.file__tag { font-size: var(--huleedu-workbench-control-text); font-weight: var(--huleedu-workbench-control-weight); color: var(--huleedu-action); }
@media (hover: hover) { .file:not([aria-disabled="true"]):not(.file--current):hover { background: var(--huleedu-action-05); } }
</style>
