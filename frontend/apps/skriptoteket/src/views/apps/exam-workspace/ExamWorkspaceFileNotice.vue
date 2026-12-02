<script setup lang="ts">
/**
 * Exam workspace shared file notice.
 *
 * Domain purpose:
 *   The one notice above the workspace for a file the app cannot take in:
 *   one sentence stating the outcome, with the resolving action on the
 *   shared SystemMessage and the remaining glyph-only actions on the file
 *   row. A saved exam in a format the app cannot read retries the load
 *   from the deep link; the same saved exam in a drawer row offers no
 *   retry and only downloads or removes; a refused browser draft
 *   downloads as a file; an unreadable draft downloads as a file;
 *   a full Mina filer removes the browser draft.
 *   Action names live in the tooltip and aria-label only; no text sits
 *   inside any glyph button. While an action runs every button is disabled.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceTeacherHost` above the view for a browser
 *     draft Mina filer refused for good, by the Öppna drawer for a
 *     saved exam in a format the app cannot read, and by the guest host
 *     for an unreadable stored draft; the notice classes and the
 *     leading glyph follow `ExamWorkspaceSignInPrompt`, and the
 *     glyph-only buttons follow the `.xw-tool` pattern in
 *     `ExamWorkspaceQuestionTools`.
 *   - Presentation only: the caller owns the reason, the busy state and
 *     every action. The notice must stay until the caller clears it, so
 *     the SystemMessage carries no close button.
 */

import { computed } from "vue";

import { SystemMessage, UiGlyph } from "../../../components/ui";
import {
  EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_PERMANENT_COPY,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_REMOVE_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_UNREADABLE_COPY,
  EXAM_WORKSPACE_FILE_NOTICE_GUEST_VAULT_FULL_COPY,
  EXAM_WORKSPACE_FILE_NOTICE_RETRY_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_SAVED_REMOVE_NAME,
  EXAM_WORKSPACE_FILE_NOTICE_SAVED_UNREADABLE_COPY,
} from "./examWorkspaceFileNoticeCopy";

const props = defineProps<{
  reason:
    | "guest_permanent"
    | "guest_vault_full"
    | "saved_unreadable"
    | "saved_unreadable_row"
    | "guest_unreadable";
  busy: boolean;
}>();

const emit = defineEmits<{
  download: [];
  remove: [];
  retry: [];
}>();

/** Both saved reasons share the copy; a drawer row is the deep-link notice without a retry. */
const isSavedUnreadable = computed(
  () => props.reason === "saved_unreadable" || props.reason === "saved_unreadable_row",
);

/** The notice text: a full Mina filer explains itself and names the retry. */
const noticeText = computed(() =>
  props.reason === "guest_vault_full"
    ? EXAM_WORKSPACE_FILE_NOTICE_GUEST_VAULT_FULL_COPY
    : isSavedUnreadable.value
      ? EXAM_WORKSPACE_FILE_NOTICE_SAVED_UNREADABLE_COPY
      : props.reason === "guest_unreadable"
        ? EXAM_WORKSPACE_FILE_NOTICE_GUEST_UNREADABLE_COPY
        : EXAM_WORKSPACE_FILE_NOTICE_GUEST_PERMANENT_COPY,
);

/** Unreadable reasons render the failure tone; the others stay informational. */
const tone = computed(() =>
  isSavedUnreadable.value || props.reason === "guest_unreadable" ? "failure" : "info",
);

/**
 * The one action the SystemMessage carries: the action that resolves the
 * reason. A saved exam the app cannot read retries the load from the deep
 * link; a drawer row for the same saved exam carries no shared action
 * because refetching the list never reopens that exam; a refused or
 * unreadable draft downloads as a file; a full Mina filer removes the
 * browser draft to make room. The other actions stay as glyph buttons on
 * the file row below.
 */
const actionLabel = computed<string | undefined>(() =>
  props.reason === "saved_unreadable"
    ? "Försök igen"
    : props.reason === "saved_unreadable_row"
      ? undefined
      : props.reason === "guest_vault_full"
        ? EXAM_WORKSPACE_FILE_NOTICE_GUEST_REMOVE_NAME
        : EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_NAME,
);

const actionEvent = computed<"download" | "remove" | "retry" | null>(() =>
  props.reason === "saved_unreadable_row"
    ? null
    : props.reason === "saved_unreadable"
      ? "retry"
      : props.reason === "guest_vault_full"
        ? "remove"
        : "download",
);

/** Fire the one resolving action; a drawer row has none and emits nothing. */
function fireAction(): void {
  const event = actionEvent.value;
  if (event === null) {
    return;
  } else if (event === "retry") {
    emit("retry");
  } else if (event === "remove") {
    emit("remove");
  } else {
    emit("download");
  }
}

/** The remove name: a saved exam is removed from Mina filer, a draft from the browser. */
const removeName = computed(() =>
  isSavedUnreadable.value
    ? EXAM_WORKSPACE_FILE_NOTICE_SAVED_REMOVE_NAME
    : EXAM_WORKSPACE_FILE_NOTICE_GUEST_REMOVE_NAME,
);

/** The glyph actions that stay on the file row beside the message action. */
const showRetry = computed(() => props.reason === "guest_vault_full");
const showDownload = computed(
  () => props.reason === "guest_vault_full" || isSavedUnreadable.value,
);
const showRemove = computed(() => props.reason !== "guest_vault_full");
</script>

<template>
  <div
    class="notice"
    data-test="exam-workspace-file-notice"
  >
    <SystemMessage
      :tone="tone"
      :action-label="actionLabel"
      :action-disabled="props.busy"
      :dismissible="false"
      @action="fireAction"
    >
      <span data-test="exam-workspace-file-notice-text">{{ noticeText }}</span>
    </SystemMessage>
    <div class="notice__rest">
      <button
        v-if="showRetry"
        type="button"
        class="xw-tool"
        :disabled="props.busy"
        :title="EXAM_WORKSPACE_FILE_NOTICE_RETRY_NAME"
        :aria-label="EXAM_WORKSPACE_FILE_NOTICE_RETRY_NAME"
        data-test="exam-workspace-file-notice-retry"
        @click="emit('retry')"
      >
        <UiGlyph
          meaning="retry"
          :size="16"
        />
      </button>
      <button
        v-if="showDownload"
        type="button"
        class="xw-tool"
        :disabled="props.busy"
        :title="EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_NAME"
        :aria-label="EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_NAME"
        data-test="exam-workspace-file-notice-download"
        @click="emit('download')"
      >
        <UiGlyph
          meaning="download"
          :size="16"
        />
      </button>
      <button
        v-if="showRemove"
        type="button"
        class="xw-tool"
        :disabled="props.busy"
        :title="removeName"
        :aria-label="removeName"
        data-test="exam-workspace-file-notice-remove"
        @click="emit('remove')"
      >
        <UiGlyph
          meaning="delete"
          :size="16"
        />
      </button>
    </div>
  </div>
</template>

<style scoped>
.notice { margin-bottom: var(--huleedu-space-3); }
/* The remaining glyph actions sit on their own row at the row end. */
.notice__rest {
  display: flex; justify-content: flex-end; gap: var(--huleedu-space-1);
  margin-top: var(--huleedu-space-1-5);
}
</style>
