<script setup lang="ts">
import { computed } from "vue";

import type { EditorChatMessage } from "../../composables/editor/chat/editorChatTypes";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import ChatComposer from "./ChatComposer.vue";
import ChatMessageList from "./ChatMessageList.vue";
import { SystemMessage, UiDenseActionButton, UiGlyph } from "../ui";

type ChatDrawerProps = {
  variant?: "drawer" | "column";
  isOpen: boolean;
  isCollapsed: boolean;
  messages: EditorChatMessage[];
  isStreaming: boolean;
  isEditOpsLoading: boolean;
  editOpsIsSlow?: boolean;
  editOpsError?: string | null;
  editOpsDisabledMessage?: string | null;
  clearDraftToken?: number;
  error: string | null;
  aiBlockedNote?: string | null;
};

const props = withDefaults(defineProps<ChatDrawerProps>(), {
  variant: "drawer",
  editOpsIsSlow: false,
  editOpsError: null,
  editOpsDisabledMessage: null,
  clearDraftToken: 0,
  aiBlockedNote: null,
});

const emit = defineEmits<{
  (event: "close"): void;
  (event: "send", message: string): void;
  (event: "cancel"): void;
  (event: "clear"): void;
  (event: "clearError"): void;
  (event: "clearEditOpsError"): void;
  (event: "clearEditOpsDisabled"): void;
  (event: "toggleCollapse"): void;
  (event: "requestEditOps", message: string): void;
}>();

const { message: chatErrorMessage, dismiss: dismissChatError } = useDismissibleMessage(() => props.error);
const { message: editOpsErrorMessage, dismiss: dismissEditOpsError } = useDismissibleMessage(
  () => props.editOpsError,
);
const { message: editOpsDisabledMessage, dismiss: dismissEditOpsDisabled } = useDismissibleMessage(
  () => props.editOpsDisabledMessage,
);

function handleChatErrorDismiss(): void {
  dismissChatError();
  emit("clearError");
}

function handleEditOpsErrorDismiss(): void {
  dismissEditOpsError();
  emit("clearEditOpsError");
}

function handleEditOpsDisabledDismiss(): void {
  dismissEditOpsDisabled();
  emit("clearEditOpsDisabled");
}

const isColumnVariant = computed(() => props.variant === "column");
const isRailOnlyOnMobile = computed(() => isColumnVariant.value && props.isCollapsed);

const hasStatusPanel = computed(
  () =>
    Boolean(chatErrorMessage.value) ||
    Boolean(editOpsErrorMessage.value) ||
    Boolean(editOpsDisabledMessage.value),
);

const assistantActivity = computed(() => {
  if (!props.isStreaming) {
    return null;
  }

  for (let index = props.messages.length - 1; index >= 0; index -= 1) {
    const message = props.messages[index];
    if (message.role !== "assistant") continue;
    if (!message.isStreaming) continue;

    const visible =
      message.reveal === "type" ? (message.visibleContent ?? "") : (message.content ?? "");
    return visible.length > 0 ? "writing" : "thinking";
  }

  return "thinking";
});
</script>

<template>
  <Teleport
    v-if="!isColumnVariant"
    to="body"
  >
    <Transition name="drawer-backdrop">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-40 bg-navy/40 lg:hidden"
        @click="emit('close')"
      />
    </Transition>
  </Teleport>

  <aside
    :class="[
      'fixed inset-y-0 right-0 z-50 bg-modal border-l border-navy/20 shadow-md flex flex-col lg:relative lg:inset-auto lg:z-auto lg:h-full lg:overflow-hidden',
      isRailOnlyOnMobile ? 'w-[var(--chat-rail-width,64px)]' : 'w-full',
      props.variant === 'column' ? 'lg:border-0 lg:shadow-none lg:bg-transparent' : '',
    ]"
    role="dialog"
    aria-modal="true"
    aria-labelledby="chat-drawer-title"
  >
    <div
      class="chat-shell"
      :class="{ 'chat-shell--collapsed': props.isCollapsed }"
    >
      <div
        class="chat-body"
        :class="{ 'chat-body--collapsed': props.isCollapsed }"
        :aria-hidden="props.isCollapsed"
        :inert="props.isCollapsed"
      >
        <div class="p-3 pr-10 border-b border-navy/30">
          <h2
            id="chat-drawer-title"
            class="text-section-title text-navy"
          >
            Kodassistenten
          </h2>
        </div>

        <div class="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div
            v-if="hasStatusPanel"
            class="shrink-0 border-b border-navy/20 px-3 py-2 space-y-2"
          >
            <SystemMessage
              :model-value="chatErrorMessage"
              tone="failure"
              dismissible
              @dismiss="handleChatErrorDismiss"
            />
            <SystemMessage
              :model-value="editOpsErrorMessage"
              tone="failure"
              dismissible
              @dismiss="handleEditOpsErrorDismiss"
            />
            <SystemMessage
              :model-value="editOpsDisabledMessage"
              tone="warning"
              dismissible
              role="status"
              aria-live="polite"
              aria-atomic="true"
              @dismiss="handleEditOpsDisabledDismiss"
            />
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto px-3 py-2">
            <ChatMessageList :messages="props.messages" />
          </div>

          <div class="shrink-0 border-t border-navy/20 px-3 py-3">
            <ChatComposer
              :is-streaming="props.isStreaming"
              :is-edit-ops-loading="props.isEditOpsLoading"
              :assistant-activity="assistantActivity"
              :can-clear="props.messages.length > 0"
              :edit-ops-is-slow="props.editOpsIsSlow"
              :clear-draft-token="props.clearDraftToken"
              :ai-blocked-note="props.aiBlockedNote"
              @send="emit('send', $event)"
              @clear="emit('clear')"
              @cancel="emit('cancel')"
              @request-edit-ops="emit('requestEditOps', $event)"
            />
          </div>
        </div>
      </div>

      <div class="chat-rail">
        <UiDenseActionButton
          :label="props.isCollapsed ? 'Expandera kodassistenten' : 'Minimera kodassistenten'"
          icon-only
          :expanded="!props.isCollapsed"
          @click="emit('toggleCollapse')"
        >
          <template #leading>
            <UiGlyph
              meaning="ai-assist"
              :stroke-width="1.5"
              class="size-(--huleedu-workbench-icon-size)"
              aria-hidden="true"
            />
          </template>
        </UiDenseActionButton>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.chat-shell {
  position: relative;
  display: flex;
  min-height: 0;
  height: 100%;
  overflow: hidden;
}

.chat-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  transition: transform 120ms var(--huleedu-ease-default),
    filter 120ms var(--huleedu-ease-default),
    opacity 110ms var(--huleedu-ease-default);
  will-change: transform, filter, opacity;
  transform-origin: right center;
}

.chat-body--collapsed {
  opacity: 0.22;
  filter: blur(4px);
  transform: translateX(12px);
  pointer-events: none;
}

.chat-rail {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 2;
}

.chat-shell--collapsed .chat-rail {
  position: static;
  flex: 0 0 var(--chat-rail-width, 64px);
  height: 100%;
  padding-top: var(--huleedu-space-3);
}

.drawer-backdrop-enter-active,
.drawer-backdrop-leave-active {
  transition: opacity var(--huleedu-duration-slow) var(--huleedu-ease-default);
}
.drawer-backdrop-enter-from,
.drawer-backdrop-leave-to {
  opacity: 0;
}
</style>
