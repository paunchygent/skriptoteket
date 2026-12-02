<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

import { useToastStore } from "../../stores/toast";
import { ToastHost } from "./shared";

const toast = useToastStore();

const DESKTOP_QUERY = "(min-width: 768px)";
const isDesktop = ref(
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(DESKTOP_QUERY).matches
    : false,
);

let desktopMedia: MediaQueryList | null = null;

function onDesktopMediaChange(event: MediaQueryListEvent): void {
  isDesktop.value = event.matches;
}

onMounted(() => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return;
  }
  desktopMedia = window.matchMedia(DESKTOP_QUERY);
  isDesktop.value = desktopMedia.matches;
  desktopMedia.addEventListener("change", onDesktopMediaChange);
});

onBeforeUnmount(() => {
  desktopMedia?.removeEventListener("change", onDesktopMediaChange);
  desktopMedia = null;
});
</script>

<template>
  <Teleport to="body">
    <ToastHost
      class="skriptoteket-toast-host"
      :toasts="toast.toasts"
      :placement="isDesktop ? 'top' : 'bottom'"
      @dismiss="toast.dismiss"
      @action="toast.runAction"
      @pause="toast.pause"
      @resume="toast.resume"
    />
  </Teleport>
</template>

<style scoped>
.skriptoteket-toast-host {
  --huleedu-toast-top: calc(var(--shell-top, 56px) + var(--huleedu-space-4));
  --huleedu-toast-bottom: calc(var(--huleedu-space-4) + env(safe-area-inset-bottom));
  --huleedu-toast-width: min(var(--huleedu-max-width-md), calc(100vw - 2 * var(--huleedu-space-4)));
  --huleedu-toast-inline-end: calc((100vw - min(var(--huleedu-max-width-md), calc(100vw - 2 * var(--huleedu-space-4)))) / 2);
}

@media (min-width: 768px) {
  .skriptoteket-toast-host {
    --huleedu-toast-width: var(--huleedu-max-width-md);
    --huleedu-toast-inline-end: var(--huleedu-space-6);
  }
}
</style>
