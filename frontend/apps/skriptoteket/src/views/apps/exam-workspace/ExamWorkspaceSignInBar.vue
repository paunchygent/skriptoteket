<script setup lang="ts">
/**
 * Exam workspace guest sign-in bar.
 *
 * Domain purpose:
 *   The one row a guest sees above the workspace when a signed-in action
 *   needs an account: the sign-in prompt with its "Logga in" action. The
 *   prompt's close dismisses the row.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceView` while its guest sign-in prompt is set;
 *     the prompt state lives in `useExamWorkspaceGuestSignIn`.
 */

import ExamWorkspaceSignInPrompt from "./ExamWorkspaceSignInPrompt.vue";

const props = defineProps<{
  /** Depart under the held editing lock; true when it is safe to leave. */
  depart: (leave: () => boolean | Promise<boolean>) => Promise<boolean>;
  /** The guest sign-in message the prompt renders. */
  message: string;
}>();

const emit = defineEmits<{
  /** The guest dismissed the prompt without signing in. */
  dismiss: [];
}>();
</script>

<template>
  <div
    class="ws__bar"
  >
    <ExamWorkspaceSignInPrompt
      :depart="props.depart"
      :message="props.message"
      dismissible
      @dismiss="emit('dismiss')"
    />
  </div>
</template>
