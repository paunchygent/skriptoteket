<script setup lang="ts">
/**
 * Exam workspace inline notice.
 *
 * Domain purpose:
 *   One sentence in the editor about what the last command did: what a type
 *   change removed, that an instruction went with its last question, or why
 *   a delete was refused. A change the teacher can take back says that the
 *   header's Ångra restores it; a refusal changed nothing. The notice stays
 *   until the teacher closes it or selects another entry (user ruling
 *   2026-10-17: these outcomes are inline, never toasts).
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceQuestionEditor` and
 *     `ExamWorkspaceInstructionEditor`; the notices come from
 *     `useExamWorkspaceStructure`.
 */

import { computed } from "vue";

import { SystemMessage } from "../../../components/ui";
import type { ExamWorkspaceNotice } from "./useExamWorkspaceStructure";

const props = defineProps<{ notice: ExamWorkspaceNotice }>();

const emit = defineEmits<{ dismiss: [] }>();

const testId = computed(() => (props.notice.kind === "type" ? "exam-workspace-type-notice" : "exam-workspace-delete-notice"));
const tone = computed(() => (props.notice.kind === "refused" ? "failure" : "info"));
const text = computed(() =>
  props.notice.kind === "refused" ? props.notice.text : `${props.notice.text} Ångra återställer det.`,
);
</script>

<template>
  <SystemMessage
    :model-value="text"
    :tone="tone"
    class="notice"
    :data-test="testId"
    dismissible
    @dismiss="emit('dismiss')"
  />
</template>

<style scoped>
.notice { margin-bottom: var(--huleedu-space-3); }
</style>
