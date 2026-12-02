<script setup lang="ts">
/**
 * Exam workspace guest sign-in prompt.
 *
 * Domain purpose:
 *   The inline notice a guest sees where a signed-in teacher's action needs
 *   an account: the sentence plus a "Logga in" action into the shared auth
 *   ceremony, returning to the signed-in exam workspace. Inline only, never
 *   a toast. Following the action departs through the `depart` prop, which
 *   stores the pending edit and keeps the editing lock held across the
 *   redirect, so signing in never abandons the working copy before its
 *   autosave; a failed departure stays and shows the
 *   inline failure copy instead of navigating.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceGuestHost` for a hit guest limit and by
 *     `ExamWorkspaceSignInBar` with its dismiss; the next
 *     unit renders it for import and AI gating too.
 *   - Builds the login link with `sharedAuthCeremonyUrl` exactly like the
 *     classroom planner guest view does. The prompt must stay until the
 *     caller clears it, so the message itself carries no close button; the
 *     bar passes `dismissible` to offer its own dismiss through the
 *     SystemMessage close instead.
 */

import { computed, ref } from "vue";

import { sharedAuthCeremonyUrl } from "../../../api/sharedAuth";
import { redirectToSharedAuthCeremony } from "../../../composables/auth/sharedAuthRedirect";
import { SystemMessage } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import { EXAM_WORKSPACE_DEPARTURE_FAILURE_COPY } from "./examWorkspaceSignIn";

const props = withDefaults(
  defineProps<{
    /** Depart under the held editing lock; true when it is safe to leave. */
    depart: (leave: () => boolean | Promise<boolean>) => Promise<boolean>;
    message: string;
    /** Offer the SystemMessage close, which the parent owns through `dismiss`. */
    dismissible?: boolean;
  }>(),
  { dismissible: false },
);

const emit = defineEmits<{ dismiss: [] }>();

const loginUrl = computed(() =>
  sharedAuthCeremonyUrl({
    nextPath: "/apps/exam-workspace",
    origin: window.location.origin,
  }),
);

/** Leaving the working copy behind can abandon it before its autosave. */
const settleFailed = ref(false);
const { message: departureKey, dismiss: dismissDepartureError } = useDismissibleMessage(() =>
  settleFailed.value ? "departure" : null,
);

async function followLogin(): Promise<void> {
  settleFailed.value = false;
  const settled = await props.depart(() => {
    redirectToSharedAuthCeremony(loginUrl.value);
    return true;
  });
  if (!settled) {
    settleFailed.value = true;
  }
}
</script>

<template>
  <div
    class="notice"
    data-test="exam-workspace-sign-in-prompt"
  >
    <SystemMessage
      tone="info"
      action-label="Logga in"
      :dismissible="props.dismissible"
      data-test="exam-workspace-sign-in-prompt-message"
      @action="followLogin"
      @dismiss="emit('dismiss')"
    >
      {{ props.message }}
    </SystemMessage>
    <SystemMessage
      v-if="departureKey"
      tone="failure"
      dismissible
      data-test="exam-workspace-sign-in-prompt-error"
      @dismiss="dismissDepartureError"
    >
      {{ EXAM_WORKSPACE_DEPARTURE_FAILURE_COPY }}
    </SystemMessage>
  </div>
</template>

<style scoped>
.notice { margin-bottom: var(--huleedu-space-3); }
</style>
