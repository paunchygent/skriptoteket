import { computed, ref, watch, type ComputedRef } from "vue";

/**
 * Purpose:
 *     Give a SystemMessage whose text the caller cannot write (a computed value
 *     or a prop) a dismissal the caller owns.
 *
 * Relationships:
 *     - The shared SystemMessage leaves visibility to its parent: dismissing
 *       only emits `update:modelValue(null)` and `dismiss`. A message bound to
 *       a writable ref uses `v-model` directly; this composable serves the
 *       other call sites.
 *
 * Contract:
 *     - `message` is the source text until the user dismisses it, then null.
 *     - The message shows again as soon as the source text changes, including
 *       a change to null and back to the same text.
 */
export function useDismissibleMessage(source: () => string | null | undefined): {
  message: ComputedRef<string | null>;
  dismiss: () => void;
} {
  const dismissed = ref(false);

  watch(source, () => {
    dismissed.value = false;
  });

  const message = computed(() => {
    const text = source();
    return text && !dismissed.value ? text : null;
  });

  function dismiss(): void {
    dismissed.value = true;
  }

  return { message, dismiss };
}
