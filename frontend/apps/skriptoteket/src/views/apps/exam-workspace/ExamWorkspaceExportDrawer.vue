<script setup lang="ts">
/**
 * Exam workspace Exportera drawer.
 *
 * Domain purpose:
 *   Export the saved exam with every choice in view: the format, and whether
 *   the file downloads or stays in Mina filer as the exam's one file of that
 *   format, replacing the earlier one. What stops the export comes first,
 *   with its fix, and disables the export until the last one is fixed; the
 *   export saves the exam first and runs from the version just saved (user
 *   rule 2026-10-17). After a QTI export the drawer lists what Exam.net
 *   loses on import, so the teacher can correct it there.
 *
 * Relationships:
 *   - Rendered inside `ExamWorkspaceDrawer` by `ExamWorkspaceView`; the
 *     exports run through `useExamWorkspaceExports`.
 */

import { computed, ref } from "vue";

import type {
  ExamWorkspaceExportChecklistEntry,
  ExamWorkspaceExportTarget,
} from "../../../api/examWorkspaceExports";
import { UiDenseActionButton, UiGlyph, SystemMessage } from "../../../components/ui";
import ExamWorkspaceExportBlockers from "./ExamWorkspaceExportBlockers.vue";
import type { ExamWorkspaceBlockerEntry } from "./examWorkspaceBlockers";
import { EXAM_WORKSPACE_EXPORT_FORMATS, EXAM_WORKSPACE_EXPORT_FORMAT_BY_TARGET, QTI_ZERO_POINTS_NOTE } from "./examWorkspaceExportFormats";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import { useInjectedExamWorkspaceStore } from "./examWorkspaceStore";

type Destination = "download" | "files";

const props = defineProps<{
  blockers: ExamWorkspaceBlockerEntry[];
  busy: boolean;
  suggestBusy: boolean;
  exportingTarget: ExamWorkspaceExportTarget | null;
  /** When the exam's file of each format was saved in Mina filer this session. */
  savedExports: Partial<Record<ExamWorkspaceExportTarget, string>>;
  checklist: ExamWorkspaceExportChecklistEntry[];
  notice: string | null;
  /** What the last export made, e.g. "QTI-paketet är skapat." */
  result: string | null;
  /** Some question is worth 0 points, which Exam.net imports as 1. */
  zeroPoints: boolean;
  /**
   * The question list's label per item id ("2", "1b"), the one source the
   * list rows and the editor headings read; the drawer names each row with
   * it. Empty while the host has not wired the list in.
   */
  questionLabel?: (itemId: string) => string | null;
}>();

const emit = defineEmits<{
  run: [target: ExamWorkspaceExportTarget, destination: Destination];
  goto: [blocker: ExamWorkspaceBlockerEntry];
  fix: [blocker: ExamWorkspaceBlockerEntry];
  suggestAll: [];
}>();

const target = ref<ExamWorkspaceExportTarget>("qti");
const destination = ref<Destination>("download");
const { message: noticeKey, dismiss: dismissNotice } = useDismissibleMessage(() => props.notice);
const { message: resultKey, dismiss: dismissResult } = useDismissibleMessage(() => props.result);
const store = useInjectedExamWorkspaceStore();
const isGuest = computed(() => store.teacher === null);

const format = computed(() => EXAM_WORKSPACE_EXPORT_FORMAT_BY_TARGET[target.value]);
const replaced = computed(() => props.savedExports[target.value] ?? null);
const disabled = computed(() => props.blockers.length > 0 || props.busy || props.exportingTarget !== null);

/** The row heading: the list label for the entry's item id, else the bare text. */
function checklistHeading(entry: ExamWorkspaceExportChecklistEntry): string {
  const label = props.questionLabel?.(entry.item_id) ?? null;
  return label === null ? entry.question_text : `Fråga ${label}: ${entry.question_text}`;
}
</script>

<template>
  <ExamWorkspaceExportBlockers
    v-if="blockers.length > 0"
    :blockers="blockers"
    :fix-disabled="busy"
    :suggest-busy="suggestBusy"
    test-id="exam-workspace-export-drawer-blockers"
    @goto="emit('goto', $event)"
    @fix="emit('fix', $event)"
    @suggest-all="emit('suggestAll')"
  />

  <section class="sect">
    <fieldset class="format-list">
      <legend>Format</legend>
      <label
        v-for="entry in EXAM_WORKSPACE_EXPORT_FORMATS"
        :key="entry.target"
        class="choice"
      >
        <input
          type="radio"
          name="exam-workspace-export-format"
          class="xw-radio"
          :checked="target === entry.target"
          :data-test="`exam-workspace-export-format-${entry.target}`"
          @change="target = entry.target"
        >
        <span>{{ entry.name }}</span>
      </label>
    </fieldset>
    <p class="xw-hint">
      {{ format.hint }}
    </p>
    <p
      v-if="target === 'qti' && zeroPoints"
      class="xw-hint"
      data-test="exam-workspace-export-zero-points"
    >
      <UiGlyph
        meaning="info"
        class="size-(--huleedu-workbench-icon-size)"
      />{{ QTI_ZERO_POINTS_NOTE }}
    </p>
  </section>

  <section class="sect">
    <h3>Mål</h3>
    <label class="choice">
      <input
        v-model="destination"
        type="radio"
        name="exam-workspace-export-destination"
        value="download"
        data-test="exam-workspace-export-destination-download"
      >
      <span>Ladda ner</span>
    </label>
    <label
      v-if="!isGuest"
      class="choice"
    >
      <input
        v-model="destination"
        type="radio"
        name="exam-workspace-export-destination"
        value="files"
        data-test="exam-workspace-export-destination-files"
      >
      <span>Spara i Mina filer<small>{{ replaced ? `Ersätter ${format.name}-filen från ${replaced}` : "Visas under provet i Mina filer" }}</small></span>
    </label>
  </section>

  <section class="sect">
    <UiDenseActionButton
      :label="destination === 'files' ? 'Spara i Mina filer' : 'Ladda ner'"
      busy-label="Exporterar …"
      tone="primary"
      :busy="exportingTarget !== null"
      :disabled="disabled"
      data-test="exam-workspace-export-run"
      @click="emit('run', target, destination)"
    >
      <template #leading>
        <UiGlyph
          :meaning="exportingTarget ? 'busy' : destination === 'files' ? 'save-to-files' : 'download'"
          class="size-(--huleedu-workbench-icon-size)"
        />
      </template>
    </UiDenseActionButton>
    <SystemMessage
      v-if="noticeKey"
      class="run-msg"
      tone="failure"
      dismissible
      data-test="exam-workspace-export-notice"
      @dismiss="dismissNotice"
    >
      <UiGlyph
        meaning="status-warning"
        class="size-(--huleedu-navigation-icon-size)"
      />{{ notice }}
    </SystemMessage>
    <SystemMessage
      v-else-if="resultKey"
      class="run-msg"
      tone="success"
      dismissible
      data-test="exam-workspace-export-result"
      @dismiss="dismissResult"
    >
      <UiGlyph
        meaning="status-success"
        class="size-(--huleedu-navigation-icon-size)"
      />{{ result }}
    </SystemMessage>
  </section>

  <section
    v-if="checklist.length > 0"
    class="sect"
    data-test="exam-workspace-export-checklist"
  >
    <h3>
      <UiGlyph
        meaning="export-checklist"
        class="size-(--huleedu-navigation-icon-size)"
      />Det här tappar Exam.net vid import
    </h3>
    <ul class="checklist">
      <li
        v-for="(entry, index) in checklist"
        :key="index"
        class="xl"
      >
        <b :title="entry.question_text">{{ checklistHeading(entry) }}</b>
        <template v-if="entry.kind === 'free_text_criteria'">
          <span
            v-for="(criterion, criterionIndex) in entry.criteria"
            :key="criterionIndex"
          >{{ criterion.text }} ({{ criterion.points }} p)</span>
        </template>
        <span v-else-if="entry.kind === 'all_or_nothing'">Exam.net ger 1 poäng. Sätt {{ entry.points }} poäng.</span>
        <span v-else>Frågan ger {{ entry.points }} poäng. Varje lucka får {{ entry.gap_points }} poäng.</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.sect h3, .sect legend {
  display: flex; align-items: center; gap: var(--huleedu-space-2); min-height: 28px; margin: 0 0 var(--huleedu-space-2-5);
  font-size: var(--huleedu-type-nested-title-size); font-weight: var(--huleedu-type-nested-title-weight); line-height: var(--huleedu-type-title-leading);
}
.sect fieldset { border: 0; margin: 0; padding: 0; }
.run-msg { margin: var(--huleedu-space-1-5) 0 0; }
.choice { display: flex; align-items: flex-start; gap: var(--huleedu-space-3); padding: var(--huleedu-space-1-5) 0; font-size: var(--huleedu-type-field-label-size); font-weight: var(--huleedu-type-field-label-weight); cursor: pointer; }
.choice small { display: block; color: var(--huleedu-navy-60); font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); }
.choice input { flex: none; width: 18px; height: 18px; margin: var(--huleedu-space-0-5) 0 0; accent-color: var(--huleedu-action); }
.checklist { margin: 0; padding: 0; list-style: none; border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-panel-radius); background: var(--huleedu-surface-content); }
.xl { display: grid; gap: var(--huleedu-space-0-5); padding: var(--huleedu-space-2-5) var(--huleedu-space-3); border-top: var(--huleedu-border-width) solid var(--huleedu-surface-divider); font-size: var(--huleedu-type-list-item-title-size); font-weight: var(--huleedu-type-list-item-title-weight); line-height: var(--huleedu-type-list-item-title-leading); }
.xl:first-child { border-top: 0; }
.xl b { font-size: var(--huleedu-type-list-item-title-size); font-weight: var(--huleedu-type-list-item-title-weight); line-height: var(--huleedu-type-list-item-title-leading); }
.xl span { font-size: var(--huleedu-type-supporting-size); font-weight: var(--huleedu-type-supporting-weight); color: var(--huleedu-navy-70); }
</style>
