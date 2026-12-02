<script setup lang="ts">
/**
 * Exam workspace header.
 *
 * Domain purpose:
 *   One row above every question: the title block (title, pencil and the
 *   plain course and points line), the Uppgifter command that opens Provets
 *   uppgifter, the file commands (Nytt prov, Öppna, Spara som …, Exportera, Importera),
 *   PDF, the AI glyph and the fixed-width autosave status slot (Sparat, Sparar…, Inte sparat). Clicking
 *   the title or the pencil renames the exam in place: Enter or blur commits,
 *   Escape restores. On a phone the title block moves into the shell's top bar
 *   (`#app-topbar-page-slot`).
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceView`; holds no exam state and emits every
 *     intent. Exportera comes in through the `export` slot.
 *   - Undo and redo live in the editor toolbar; their shortcuts are owned by
 *     TASK-SKRIPT-40-04-14.
 */

import { computed, nextTick, ref } from "vue";

import { UiDenseActionButton, UiGlyph, UiSaveStatus } from "../../../components/ui";
import type { UiSaveStatusKind } from "../../../components/ui";
import { GUEST_AI_SIGN_IN } from "./examWorkspaceGuestCopy";
import { LEASE_LOST_COPY } from "./useExamWorkspaceSaveStatus";
import { aiDailyLimitFor } from "../../../composables/aiDailyLimit";
import { useExamWorkspaceSignIn } from "./examWorkspaceSignIn";
import { useExamWorkspaceAiMode } from "./useExamWorkspaceAiMode";

export type ExamWorkspaceSaveState = "saving" | "saved" | "unsaved";

const props = defineProps<{
  title: string | null;
  saveState: ExamWorkspaceSaveState;
  saveText: string;
  /** The status tooltip: the `Inte sparat` reason, or the saved confirmation. */
  saveTitle: string | null;
  /** True when the failed notice's retry can succeed (a failed store, not a refusal). */
  saveRetryable: boolean;
  courseLabel: string | null;
  total: number;
  detailsOpen: boolean;
  openDrawerOpen: boolean;
  /** The exam is open and editable, so its title can be renamed. */
  canRename: boolean;
  /** An exam is open and nothing runs, so it can be copied or read again. */
  canSaveAs: boolean;
  suggestBusy: boolean;
  suggestDisabled: boolean;
  isPhone: boolean;
  /** A new exam is being created; the Nytt prov command locks while it runs. */
  newExamBusy: boolean;
  /** The Förhandsgranska panel is open beside the editor. */
  previewOpen: boolean;
}>();

const emit = defineEmits<{
  toggleDetails: [];
  toggleOpen: [];
  newExam: [];
  saveAs: [];
  importFile: [];
  suggestAll: [];
  togglePreview: [];
  renameTitle: [title: string];
  /** The failed-save notice action: store the pending edit now. */
  retrySave: [];
}>();

/**
 * The shared save status kind: `saving` and `saved` render the line, an
 * `unsaved` state whose retry can succeed renders the failed notice with
 * its reason, and an `unsaved` state with the lease reason renders nothing
 * (kind `none`): retrying cannot succeed while the tab is read-only, and
 * the lease notice owns that message and its `Ta över` action. The exam
 * workspace has no server-side draft conflict, so `conflict` is never used.
 */
const saveKind = computed<UiSaveStatusKind>(() => {
  if (props.saveState === "saving") return "saving";
  if (props.saveState === "saved") return "saved";
  return props.saveTitle === LEASE_LOST_COPY ? "none" : "failed";
});

/**
 * The shared status labels: `saved` keeps the header's own saved text
 * (`Sparat HH:MM`, guest `Sparat i webbläsaren HH:MM`) and `failedMessage`
 * keeps the `Inte sparat` reason. The saved confirmation tooltip has no
 * place on the shared status, so it is not shown. Whether the failed
 * notice offers a retry is `saveRetryable` (see the template): only a failed
 * store can succeed on retry, while a refusal (a save rule or a server 422)
 * shows its reason with no action until the teacher fixes the field.
 */
const saveLabels = computed(() => ({
  ...(props.saveState === "saved" ? { saved: props.saveText } : {}),
  ...(saveKind.value === "failed" && props.saveTitle !== null
    ? { failedMessage: props.saveTitle }
    : {}),
}));

/** True while the failed notice shows: the wrapper compacts inline on desktop
 * and carries the full reason as its tooltip and accessible name. */
const saveFailed = computed(() => props.title !== null && saveKind.value === "failed");

const requestSignIn = useExamWorkspaceSignIn();
/** Guest controls stay enabled and ask for sign-in; every signed-in user's control runs. */
const aiMode = useExamWorkspaceAiMode();
const isGuest = computed(() => aiMode.value === "guest");
/** The door's daily limit disables the suggest-all button for the page session. */
const { note: aiDailyLimitNote, reached: limitReached } = aiDailyLimitFor("small");

const editingTitle = ref(false);
const draft = ref("");
const titleInput = ref<HTMLInputElement | null>(null);

async function startRename(): Promise<void> {
  if (!props.canRename || props.title === null || editingTitle.value) return;
  draft.value = props.title;
  editingTitle.value = true;
  await nextTick();
  titleInput.value?.focus();
  titleInput.value?.select();
}

/** Enter and blur both commit; the flag keeps the blur after Enter or Escape from committing twice. */
function commitRename(): void {
  if (!editingTitle.value) return;
  editingTitle.value = false;
  const next = draft.value.replace(/\s+/g, " ").trim();
  if (next !== "" && next !== props.title) emit("renameTitle", next);
}

function cancelRename(): void {
  editingTitle.value = false;
}

function handleSuggestAll(): void {
  if (limitReached.value) {
    return;
  }
  if (isGuest.value) {
    requestSignIn(GUEST_AI_SIGN_IN);
    return;
  }
  emit("suggestAll");
}
</script>

<template>
  <div
    class="ws-head"
    data-test="exam-workspace-header"
  >
    <Teleport
      to="#app-topbar-page-slot"
      defer
      :disabled="!isPhone"
    >
      <div class="ws-title">
        <div class="ws-title__row">
          <input
            v-if="editingTitle"
            ref="titleInput"
            v-model="draft"
            type="text"
            class="ws-title__input"
            aria-label="Provets namn"
            data-test="exam-workspace-title-input"
            @keydown.enter.prevent="commitRename"
            @keydown.esc.prevent="cancelRename"
            @blur="commitRename"
          >
          <template v-else>
            <button
              type="button"
              class="ws-title__button"
              :disabled="title === null || !canRename"
              :title="title ?? undefined"
              data-test="exam-workspace-title"
              @click="startRename"
            >
              <span class="ws-title__text">{{ title ?? "Inget prov öppet" }}</span>
            </button>
            <button
              v-if="title !== null"
              type="button"
              class="xw-tool"
              :disabled="!canRename"
              title="Byt namn på provet"
              aria-label="Byt namn på provet"
              data-test="exam-workspace-rename"
              @click="startRename"
            >
              <UiGlyph
                meaning="edit"
                :size="16"
              />
            </button>
          </template>
        </div>
        <p
          v-if="title !== null"
          class="ws-meta"
          data-test="exam-workspace-meta"
        >
          {{ courseLabel ?? "Utan kurs" }} · {{ total }} p
        </p>
      </div>
    </Teleport>

    <div
      class="ws-tools"
      role="toolbar"
      aria-label="Provet"
    >
      <template v-if="title !== null">
        <button
          type="button"
          class="xw-cmd"
          :aria-expanded="detailsOpen"
          aria-haspopup="dialog"
          aria-label="Provets uppgifter"
          title="Provets uppgifter"
          data-test="exam-workspace-details"
          @click="emit('toggleDetails')"
        >
          <UiGlyph
            meaning="info"
            :size="20"
          /><span class="ws-word">Uppgifter</span>
        </button>
        <span class="xw-toolsep" />
      </template>
      <button
        type="button"
        class="xw-cmd"
        aria-label="Nytt prov"
        title="Skapa ett nytt prov"
        data-test="exam-workspace-new-exam"
        :disabled="newExamBusy"
        @click="emit('newExam')"
      >
        <UiGlyph
          meaning="file-new"
          :size="20"
        /><span class="ws-word">Nytt prov</span>
      </button>
      <button
        type="button"
        class="xw-cmd"
        :aria-expanded="openDrawerOpen"
        aria-label="Öppna"
        title="Öppna eller importera ett prov"
        data-test="exam-workspace-open"
        @click="emit('toggleOpen')"
      >
        <UiGlyph
          meaning="open-files"
          :size="20"
        /><span class="ws-word">Öppna</span>
      </button>
      <button
        v-if="!isGuest"
        type="button"
        class="xw-cmd"
        :disabled="!canSaveAs"
        aria-label="Spara som …"
        title="Spara som …"
        data-test="exam-workspace-save-as-command"
        @click="emit('saveAs')"
      >
        <UiGlyph
          meaning="copy"
          :size="20"
        /><span class="ws-word">Spara som</span>
      </button>
      <slot name="export" />
      <button
        type="button"
        class="xw-cmd"
        aria-label="Importera prov"
        title="Importera prov"
        data-test="exam-workspace-import"
        @click="emit('importFile')"
      >
        <UiGlyph
          meaning="file-import"
          :size="20"
        /><span class="ws-word">Importera</span>
      </button>
      <template v-if="!isPhone && !isGuest">
        <span class="xw-toolsep" />
        <button
          type="button"
          class="xw-cmd"
          :aria-pressed="previewOpen"
          aria-label="Förhandsgranska PDF"
          title="Förhandsgranska PDF"
          data-test="exam-workspace-print-preview-toggle"
          @click="emit('togglePreview')"
        >
          <UiGlyph
            meaning="preview"
            :size="20"
          /><span class="ws-word">PDF</span>
        </button>
      </template>
      <UiDenseActionButton
        icon-only
        label="Föreslå facit för frågor som saknar facit"
        :busy="suggestBusy"
        busy-label="Facitförslagen tas fram …"
        :disabled="suggestDisabled || suggestBusy || limitReached"
        :title="limitReached ? (aiDailyLimitNote ?? undefined) : suggestBusy ? 'Facitförslagen tas fram …' : 'Föreslå facit för frågor som saknar facit'"
        :aria-label="suggestBusy ? 'Facitförslagen tas fram …' : 'Föreslå facit för frågor som saknar facit'"
        :aria-description="limitReached ? (aiDailyLimitNote ?? undefined) : undefined"
        data-test="exam-workspace-suggest-all"
        @click="handleSuggestAll"
      >
        <template #leading>
          <UiGlyph
            meaning="ai-assist"
            :size="20"
          />
        </template>
      </UiDenseActionButton>
      <span
        v-if="limitReached"
        class="ws-limit"
        data-test="ai-daily-limit-note"
      >{{ aiDailyLimitNote }}</span>
    </div>
    <div
      class="ws-status-slot"
      :class="{ 'ws-status-slot--failed': saveFailed }"
      :title="saveFailed ? (saveTitle ?? undefined) : undefined"
      :aria-label="saveFailed ? (saveTitle ?? undefined) : undefined"
      :role="saveFailed ? 'group' : undefined"
    >
      <UiSaveStatus
        v-if="title !== null"
        :kind="saveKind"
        :labels="saveLabels"
        :retryable="saveRetryable"
        data-test="exam-workspace-save-state"
        @retry="emit('retrySave')"
      />
    </div>
  </div>
</template>

<style scoped>
.ws-head {
  display: flex; align-items: center; gap: var(--huleedu-space-4); flex: none;
  height: 60px; padding: 0 var(--huleedu-space-6); border-bottom: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}
.ws-title { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: var(--huleedu-space-0-5); }
.ws-title__row { display: flex; align-items: center; gap: var(--huleedu-space-1); max-width: 100%; min-width: 0; }
.ws-title__button {
  all: unset; box-sizing: border-box; min-width: 0; cursor: pointer; border-radius: var(--huleedu-radius-md);
  font-size: var(--huleedu-type-page-title-size); font-weight: var(--huleedu-type-page-title-weight); line-height: var(--huleedu-type-title-leading); color: var(--huleedu-navy);
}
.ws-title__button:disabled { cursor: default; color: var(--huleedu-navy-60); }
.ws-title__text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ws-title__button:focus-visible { outline: var(--huleedu-border-width-2) solid var(--huleedu-action-40); }
.ws-title__input {
  box-sizing: border-box; width: min(28em, 100%); font: inherit; font-size: var(--huleedu-type-page-title-size);
  font-weight: var(--huleedu-type-page-title-weight); line-height: var(--huleedu-type-title-leading); color: var(--huleedu-navy); padding: 0 var(--huleedu-space-1-5);
  border: var(--huleedu-border-width) solid var(--huleedu-action); border-radius: var(--huleedu-radius-md); background: var(--huleedu-surface-content);
}
.ws-title__input:focus-visible { outline: var(--huleedu-border-width-2) solid var(--huleedu-action-40); outline-offset: 0; }
.ws-meta {
  margin: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); color: var(--huleedu-navy-70);
}
.ws-tools { display: flex; align-items: center; gap: var(--huleedu-space-2); flex: none; }
/* The status slot sits outside the toolbar as a header sibling: the header's
   own 16px gap keeps the prior combined toolbar/status spacing (8px toolbar
   gap + 8px side margin), so no inline margin is needed. The slot is sized
   for the widest line state ("Sparat 14:05"). */
.ws-status-slot { display: flex; align-items: center; justify-content: flex-end; flex: 0 1 auto; min-width: 8.5rem; }
/* The saved/saving line stays right-aligned without changing the row's dimensions. */
.ws-status-slot :deep(.huleedu-save-status-line) { text-align: right; }

@media (min-width: 768px) {
  /* Desktop failed status compacts inline in the same 60px row: the 21px
     "Inte sparat" line beside the notice card, keeping the shared 44px
     Retry target intact. Only the message text ellipsizes; phone keeps the
     shared stacked styling in its reserved row. */
  .ws-status-slot--failed :deep(.huleedu-save-status) {
    min-width: 0; flex-direction: row; align-items: center; gap: 0;
  }
  .ws-status-slot--failed :deep(.huleedu-system-message) { align-items: center; min-width: 0; }
  .ws-status-slot--failed :deep(.huleedu-system-message-glyph) { margin-block-start: 0; }
  .ws-status-slot--failed :deep(.huleedu-system-message-body) {
    display: flex; align-items: center; min-width: 0;
  }
  .ws-status-slot--failed :deep(.huleedu-system-message-text) {
    min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    padding-block: var(--huleedu-space-0-5);
  }
  .ws-status-slot--failed :deep(.huleedu-system-message-body > .huleedu-feedback-action) {
    margin-block-end: 0; flex: none;
  }
}
/* The daily-limit note sits next to the suggest-all button for the page
   session; two lines at most so the toolbar keeps its height. */
.ws-limit {
  max-width: 16rem; font-size: var(--huleedu-type-supporting-size); font-weight: var(--huleedu-type-supporting-weight); color: var(--huleedu-navy-70);
  line-height: var(--huleedu-type-body-leading);
}

@media (max-width: 1279px) {
  .ws-head { padding: 0 var(--huleedu-space-4); gap: var(--huleedu-space-3); }
  .ws-word { display: none; }
}
@media (max-width: 767px) {
  /* Permanent two-row status layout: the 52px command row, then a fixed 9rem
     status row (the measured 76px no-action notice plus room for wrapped copy
     and its action). The slot wrapper is always rendered and never varies
     with status; long copy scrolls instead of clipping. */
  .ws-head { height: auto; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 52px 9rem; }
  .ws-tools { flex: 1; justify-content: flex-end; }
  .ws-limit { max-width: 9rem; }
  .ws-status-slot {
    grid-column: 1 / -1; min-width: 0; width: 100%; height: 9rem; margin: 0;
    display: flex; flex-direction: column; justify-content: flex-start; align-items: stretch; overflow-y: auto;
  }
}
</style>
