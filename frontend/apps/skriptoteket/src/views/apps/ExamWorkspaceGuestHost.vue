<script setup lang="ts">
/**
 * Guest exam workspace host.
 *
 * Domain purpose:
 *   The public exam-converter URL mounts the same exam workspace a teacher
 *   uses, running on the browser guest store: the exam lives only in this
 *   browser, a stored draft reopens through the view's `?document=` address,
 *   and a hit guest limit surfaces the sign-in prompt. A signed-in visitor
 *   is sent to the signed-in workspace, which hands the draft off there.
 *   A stored draft the app cannot read shows the shared file notice with
 *   download or remove instead of the editor; only the explicit remove
 *   deletes it. Every sign-in exit first departs through the guest view
 *   under its held editing lock, so signing in never abandons the working
 *   copy before its autosave; a failed departure keeps the guest view
 *   mounted with the inline failure copy.
 *
 * Relationships:
 *   - Mounted by `curatedAppHostRegistry` for the public
 *     documents.conversion_hub entry.
 *   - Renders `ExamWorkspaceView` with the guest store, like
 *     `ExamWorkspaceTeacherHost` does with the server store.
 */

import { onMounted, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import * as publicExamWorkspaceApi from "../../api/publicExamWorkspace";
import { SystemMessage } from "../../components/ui";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { useToast } from "../../composables/useToast";
import { useAuthStore } from "../../stores/auth";
import { triggerBrowserDownload } from "../../utils/browserDownload";
import ExamWorkspaceView from "./ExamWorkspaceView.vue";
import ExamWorkspaceFileNotice from "./exam-workspace/ExamWorkspaceFileNotice.vue";
import {
  GUEST_BROWSER_ONLY_NOTICE,
  GUEST_LIMIT_SIGN_IN,
} from "./exam-workspace/examWorkspaceGuestCopy";
import { buildGuestDraftArchive } from "./exam-workspace/examWorkspaceGuestDraftArchive";
import { isGuestDraftReadable } from "./exam-workspace/examWorkspaceGuestDraftReadability";
import {
  createExamWorkspaceGuestDraftStorage,
  type StoredGuestDraft,
} from "./exam-workspace/examWorkspaceGuestDraftStorage";
import { createGuestExamWorkspaceStore } from "./exam-workspace/examWorkspaceGuestStore";
import { EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_FAILURE_COPY } from "./exam-workspace/examWorkspaceFileNoticeCopy";
import { EXAM_WORKSPACE_DEPARTURE_FAILURE_COPY } from "./exam-workspace/examWorkspaceSignIn";
import ExamWorkspaceSignInPrompt from "./exam-workspace/ExamWorkspaceSignInPrompt.vue";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const toast = useToast();

const limitReached = ref(false);
/** The stored draft the app cannot open, held for download or explicit removal. */
type GuestAdmission =
  | { kind: "pending" }
  | { kind: "readable" }
  | { kind: "unreadable"; stored: StoredGuestDraft };
/**
 * Signed-out admission: pending until the stored draft is loaded and
 * classified, readable once the editor may mount (or no draft is stored),
 * unreadable while the recovery notice owns the slot instead of the editor.
 * The editor mounts only from readable, and an unreadable lineage never
 * reaches the route, so the view's address watcher never runs the ordinary
 * outdated-open error path for it.
 */
const admission = shallowRef<GuestAdmission>({ kind: "pending" });
/** True while the unreadable draft's zip is built or its record is removed. */
const recoveryBusy = ref(false);
const guestStorage = createExamWorkspaceGuestDraftStorage();

/** True once the guest view has safely settled and left for the signed-in workspace. */
const leaving = ref(false);
/** The pending edit could not be settled, so the guest view stays mounted. */
const departureFailed = ref(false);
const { message: departureKey, dismiss: dismissDepartureError } = useDismissibleMessage(() =>
  departureFailed.value ? "departure" : null,
);
/** The browser-only notice, dismissible until admission changes again. */
const { message: browserKey, dismiss: dismissBrowserNotice } = useDismissibleMessage(() =>
  admission.value.kind === "unreadable" ? null : "browser",
);
const viewRef = ref<{
  depart: (leave: () => boolean | Promise<boolean>) => Promise<boolean>;
} | null>(null);

const guestStore = createGuestExamWorkspaceStore({
  api: publicExamWorkspaceApi,
  ids: {
    now: () => new Date().toISOString(),
    uuid: () => crypto.randomUUID(),
  },
  onLimit: () => {
    limitReached.value = true;
  },
  storage: createExamWorkspaceGuestDraftStorage(),
});

function sendSignedInVisitorToWorkspace(): void {
  void router.replace({ name: "exam-workspace" });
}

/**
 * Depart through the guest view under its held editing lock, so an in-place
 * sign-in never abandons the working copy before its autosave. With no
 * mounted view `leave` runs directly.
 */
async function departThroughView(
  leave: () => boolean | Promise<boolean>,
): Promise<boolean> {
  const view = viewRef.value;
  if (!view) {
    try {
      return await leave();
    } catch {
      return false;
    }
  }
  return view.depart(leave);
}

/** Leave for the signed-in workspace only after the working copy is stored. */
async function leaveForWorkspace(): Promise<void> {
  const left = await departThroughView(() => {
    departureFailed.value = false;
    leaving.value = true;
    sendSignedInVisitorToWorkspace();
    return true;
  });
  if (!left) {
    departureFailed.value = true;
  }
}

watch(
  () => authStore.isAuthenticated,
  (signedIn) => {
    if (signedIn) {
      void leaveForWorkspace();
    }
  },
);

onMounted(async () => {
  if (authStore.isAuthenticated) {
    await leaveForWorkspace();
    return;
  }
  const stored = await guestStorage.load();
  if (stored && !isGuestDraftReadable(stored.draft)) {
    admission.value = { kind: "unreadable", stored };
    return;
  }
  if (stored) {
    await router.replace({ query: { ...route.query, document: stored.draft.lineage_id } });
  }
  admission.value = { kind: "readable" };
});

/**
 * Save the unreadable draft as the same zip the signed-in guest download
 * saves. The stored record stays untouched; nothing is retried.
 */
async function downloadUnreadableDraft(): Promise<void> {
  const held = admission.value.kind === "unreadable" ? admission.value.stored : null;
  if (held === null || recoveryBusy.value) {
    return;
  }
  recoveryBusy.value = true;
  try {
    const current = await guestStorage.load();
    if (current?.draft.cursor !== held.draft.cursor) {
      toast.failure(EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_FAILURE_COPY);
      return;
    }
    const archive = await buildGuestDraftArchive(current);
    triggerBrowserDownload(archive.blob, archive.filename);
  } catch {
    toast.failure(EXAM_WORKSPACE_FILE_NOTICE_DOWNLOAD_FAILURE_COPY);
  } finally {
    recoveryBusy.value = false;
  }
}

/**
 * Delete the unreadable draft and its pictures from IndexedDB on the
 * explicit click, then show the normal empty guest start: the notice
 * clears, the document address clears, and the view mounts with no draft.
 * A refused clear means another tab owns the slot now, so the held draft
 * stays untouched and the current slot decides: a newer unreadable draft
 * keeps its notice, a readable one opens through the readable path, and
 * an empty slot shows the empty guest start.
 */
async function removeUnreadableDraft(): Promise<void> {
  const held = admission.value.kind === "unreadable" ? admission.value.stored : null;
  if (held === null || recoveryBusy.value) {
    return;
  }
  recoveryBusy.value = true;
  try {
    const removed = await guestStorage.clearIf(held.draft.cursor);
    if (!removed) {
      const current = await guestStorage.load();
      if (current && !isGuestDraftReadable(current.draft)) {
        admission.value = { kind: "unreadable", stored: current };
        return;
      }
      if (current) {
        await router.replace({
          query: { ...route.query, document: current.draft.lineage_id },
        });
      } else {
        await router.replace({ query: { ...route.query, document: undefined } });
      }
      admission.value = { kind: "readable" };
      return;
    }
    await router.replace({ query: { ...route.query, document: undefined } });
    admission.value = { kind: "readable" };
  } catch {
    return;
  } finally {
    recoveryBusy.value = false;
  }
}
</script>

<template>
  <div
    class="guest-host"
    data-test="exam-workspace-guest-host"
  >
    <SystemMessage
      v-if="browserKey"
      class="notice"
      tone="info"
      dismissible
      data-test="exam-workspace-guest-browser-notice"
      @dismiss="dismissBrowserNotice"
    >
      {{ GUEST_BROWSER_ONLY_NOTICE }}
    </SystemMessage>
    <ExamWorkspaceSignInPrompt
      v-if="limitReached"
      :depart="departThroughView"
      :message="GUEST_LIMIT_SIGN_IN"
    />
    <SystemMessage
      v-if="departureKey"
      class="notice"
      tone="failure"
      dismissible
      data-test="exam-workspace-guest-departure-error"
      @dismiss="dismissDepartureError"
    >
      {{ EXAM_WORKSPACE_DEPARTURE_FAILURE_COPY }}
    </SystemMessage>
    <ExamWorkspaceFileNotice
      v-if="admission.kind === 'unreadable'"
      reason="guest_unreadable"
      :busy="recoveryBusy"
      @download="downloadUnreadableDraft()"
      @remove="removeUnreadableDraft()"
    />
    <ExamWorkspaceView
      v-if="!leaving && admission.kind === 'readable'"
      ref="viewRef"
      :store="guestStore.store"
    />
  </div>
</template>

<style scoped>
.guest-host { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.guest-host > .notice { flex: none; }
.notice { margin-bottom: var(--huleedu-space-3); }
</style>
