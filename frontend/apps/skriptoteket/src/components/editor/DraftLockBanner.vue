<script setup lang="ts">
import { computed } from "vue";

import type { DraftLockState } from "../../composables/editor/useDraftLock";
import { SystemMessage, UiLoadingLine } from "../ui";

type DraftLockBannerProps = {
  state: DraftLockState;
  message: string | null;
  expiresAt: string | null;
  canForce: boolean;
  isBusy: boolean;
};

const props = defineProps<DraftLockBannerProps>();

const emit = defineEmits<{ (event: "force"): void }>();

const isVisible = computed(() => props.state !== "inactive");
const isAcquiring = computed(() => props.state === "acquiring");
const canForceTakeover = computed(() => props.state === "locked" && props.canForce);

const tone = computed(() => {
  if (props.state === "locked") return "warning";
  if (props.state === "owner") return "success";
  return "info";
});

const fallbackMessage = computed(() => {
  if (props.state === "owner") {
    return "Du har redigeringslåset. Förnyas automatiskt.";
  }
  if (props.state === "locked") {
    return "Utkastet är låst av en annan användare. Du kan läsa men inte spara eller testköra.";
  }
  if (props.state === "acquiring") {
    return "Säkrar redigeringslås...";
  }
  return null;
});

const expiresLabel = computed(() => {
  if (!props.expiresAt) return null;
  const parsed = new Date(props.expiresAt);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat("sv-SE", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "short",
  }).format(parsed);
});

const messageText = computed(() => props.message ?? fallbackMessage.value);

const forceActionLabel = computed(() => (props.isBusy ? "Tar över..." : "Ta över lås"));
</script>

<template>
  <UiLoadingLine
    v-if="isVisible && isAcquiring"
    label="Säkrar redigeringslås"
  />
  <SystemMessage
    v-else-if="isVisible && messageText"
    :tone="tone"
    :dismissible="false"
    :action-label="canForceTakeover ? forceActionLabel : undefined"
    :action-disabled="isBusy"
    @action="emit('force')"
  >
    <p>{{ messageText }}</p>
    <p v-if="expiresLabel && state === 'locked'">
      Låset går ut {{ expiresLabel }}.
    </p>
  </SystemMessage>
</template>
