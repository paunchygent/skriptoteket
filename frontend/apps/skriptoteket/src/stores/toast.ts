import { defineStore } from "pinia";
import { ref } from "vue";

import { createToastQueue } from "../components/ui";
import type { ToastQueue, ToastShowOptions } from "../components/ui";
import type { ToastItem as SharedToastItem, ToastVariant } from "../components/ui";

export type { ToastVariant };
export type ToastItem = Omit<SharedToastItem, "variant"> & { variant: ToastVariant };
export type ShowToastOptions = ToastShowOptions;

export const useToastStore = defineStore("toast", () => {
  const toasts = ref<ToastItem[]>([]);
  let queue: ToastQueue | null = null;

  function getQueue(): ToastQueue {
    if (queue === null) {
      queue = createToastQueue({
        onChange: (next: SharedToastItem[]) => {
          // The shared queue leaves variant unset when the caller omits it;
          // the store keeps the previous contract where variant is always set.
          toasts.value = next.map((toast) => ({ ...toast, variant: toast.variant ?? "info" }));
        },
      });
    }
    return queue;
  }

  function show(variant: ToastVariant, message: string, options: ToastShowOptions = {}): string {
    return getQueue().show(variant, message, options);
  }

  function info(message: string, options?: ToastShowOptions): string {
    return getQueue().info(message, options);
  }

  function success(message: string, options?: ToastShowOptions): string {
    return getQueue().success(message, options);
  }

  function warning(message: string, options?: ToastShowOptions): string {
    return getQueue().warning(message, options);
  }

  function failure(message: string, options?: ToastShowOptions): string {
    return getQueue().failure(message, options);
  }

  function dismiss(id: string): void {
    getQueue().dismiss(id);
  }

  function dismissAll(): void {
    getQueue().dismissAll();
  }

  function pause(id: string): void {
    getQueue().pause(id);
  }

  function resume(id: string): void {
    getQueue().resume(id);
  }

  function runAction(id: string): void {
    getQueue().runAction(id);
  }

  return {
    toasts,
    dismiss,
    dismissAll,
    show,
    info,
    success,
    warning,
    failure,
    pause,
    resume,
    runAction,
  };
});
