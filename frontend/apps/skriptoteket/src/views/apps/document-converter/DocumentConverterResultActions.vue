<script setup lang="ts">
/**
 * Shared file operations for the Document Converter workspace.
 *
 * Domain purpose:
 *   Keep status, retry, filename editing, download, and save actions together
 *   in the operations column regardless of whether the teacher works with an
 *   HTML/CSS project preview or a single-file conversion result.
 *
 * Relationships:
 *   - Used by `DocumentConverterView.vue`.
 *   - Receives derived route state from the project-preview, single-file, and
 *     session-history composables.
 *   - Leaves preview rendering to `DocumentConverterResultPanel.vue`.
 */

import { UiGlyph } from "../../../components/ui/shared";

import { SystemMessage, UiLoadFailed, UiLoadingLine } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";

const props = defineProps<{
  actionErrorMessage: string | null;
  canDownload: boolean;
  canSave: boolean;
  processingLabel: string | null;
  loadFailedMessage: string | null;
  inlineErrorMessage: string | null;
  filenameExtension: string | null;
  filenameStem: string;
  isDownloading: boolean;
  isRetryDisabled: boolean;
  isSaving: boolean;
  resultStateLabel: string;
}>();

const emit = defineEmits<{
  download: [];
  retry: [];
  save: [];
  updateFilenameStem: [filenameStem: string];
}>();

const { message: inlineError, dismiss: dismissInlineError } = useDismissibleMessage(
  () => props.inlineErrorMessage,
);
const { message: actionError, dismiss: dismissActionError } = useDismissibleMessage(
  () => props.actionErrorMessage,
);
</script>

<template>
  <section class="dc-result-actions">
    <div class="dc-result-actions__status-row">
      <div class="dc-result-actions__status-copy">
        <strong>{{ resultStateLabel }}</strong>
        <UiLoadingLine
          v-if="processingLabel"
          :label="processingLabel"
        />
        <UiLoadFailed
          v-else-if="loadFailedMessage"
          :message="loadFailedMessage"
          :retry-disabled="isRetryDisabled"
          @retry="emit('retry')"
        />
        <SystemMessage
          v-else-if="inlineError"
          :model-value="inlineError"
          tone="failure"
          dismissible
          @dismiss="dismissInlineError"
        />
        <SystemMessage
          v-if="actionError"
          :model-value="actionError"
          tone="failure"
          dismissible
          @dismiss="dismissActionError"
        />
      </div>
    </div>

    <label class="dc-filename-field">
      <span>Filnamn</span>
      <span class="dc-filename-field__control">
        <input
          data-testid="document-converter-filename-stem"
          type="text"
          :value="filenameStem"
          placeholder="filnamn"
          :disabled="!canDownload && !canSave"
          @input="emit('updateFilenameStem', ($event.target as HTMLInputElement).value)"
        >
        <strong v-if="filenameExtension">.{{ filenameExtension }}</strong>
      </span>
    </label>

    <div class="dc-result-actions__buttons">
      <button
        data-testid="document-converter-download"
        class="btn-ghost"
        type="button"
        :disabled="!canDownload || isDownloading"
        @click="emit('download')"
      >
        <UiGlyph
          meaning="download"
          class="size-(--huleedu-workbench-icon-size)"
          :stroke-width="2.5"
        />
        Ladda ned
      </button>
      <button
        data-testid="document-converter-save"
        class="btn-ghost"
        type="button"
        :disabled="!canSave || isSaving"
        @click="emit('save')"
      >
        <UiGlyph
          meaning="save-to-files"
          class="size-(--huleedu-workbench-icon-size)"
          :stroke-width="2.25"
        />
        Spara i Mina filer
      </button>
    </div>
  </section>
</template>
