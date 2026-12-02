/**
 * Purpose:
 *     Own the shared, Vue-free toast queue: ordering, lifetimes and actions.
 *
 * Relationships:
 *     - Items render through `components/ToastHost.vue` (`ToastItem`,
 *       `ToastVariant`); the queue never touches the DOM.
 *     - Replaces the timer logic in HuleEdu `frontend/src/stores/toast.ts`
 *       with injected clocks so tests use fake time.
 *
 * Contract:
 *     - Newest toast first; TOAST_MAX is a soft cap: at most TOAST_MAX
 *       toasts unless every queued toast is a failure.
 *     - When full, show removes the oldest non-failure toast (scan from the
 *       oldest end); failure toasts stay until closed.
 *     - When every queued toast is a failure, an incoming failure is admitted
 *       above the cap and an incoming non-failure is ignored (its id is still
 *       returned, but nothing is tracked, scheduled or emitted).
 *     - Positive durations auto-dismiss; null or <= 0 means stays until closed.
 *     - `onChange` receives a new array after every change.
 */

import type { ToastItem, ToastVariant } from "./components/ToastHost.vue";

export const TOAST_DURATION_MS: Readonly<Record<ToastVariant, number | null>> = {
  info: 5000,
  success: 5000,
  warning: 8000,
  failure: null,
};

export const TOAST_MAX = 3;

export type ToastActionHandler = { label: string; run: () => void };

export type ToastShowOptions = {
  durationMs?: number | null;
  action?: ToastActionHandler;
};

export type ToastQueueOptions = {
  onChange: (toasts: ToastItem[]) => void;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  now?: () => number;
  createId?: () => string;
};

export type ToastQueue = {
  show(variant: ToastVariant, message: string, options?: ToastShowOptions): string;
  info(message: string, options?: ToastShowOptions): string;
  success(message: string, options?: ToastShowOptions): string;
  warning(message: string, options?: ToastShowOptions): string;
  failure(message: string, options?: ToastShowOptions): string;
  dismiss(id: string): void;
  dismissAll(): void;
  pause(id: string): void;
  resume(id: string): void;
  runAction(id: string): void;
  toasts(): ToastItem[];
};

function defaultCreateId(): string {
  const cryptoValue = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoValue !== undefined && typeof cryptoValue.randomUUID === "function") {
    return cryptoValue.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createToastQueue(options: ToastQueueOptions): ToastQueue {
  const onChange = options.onChange;
  const setTimer =
    options.setTimer ?? ((callback: () => void, ms: number): unknown => setTimeout(callback, ms));
  const clearTimer = options.clearTimer ?? ((handle: unknown): void => clearTimeout(handle as never));
  const now = options.now ?? ((): number => Date.now());
  const createId = options.createId ?? defaultCreateId;

  let items: ToastItem[] = [];
  const timers = new Map<string, unknown>();
  const deadlines = new Map<string, number>();
  const pausedRemaining = new Map<string, number>();
  const actions = new Map<string, () => void>();

  function emit(): void {
    onChange([...items]);
  }

  function clearToastTimer(id: string): void {
    const handle = timers.get(id);
    if (handle !== undefined) {
      clearTimer(handle);
      timers.delete(id);
    }
    deadlines.delete(id);
  }

  function dismissInternal(id: string): boolean {
    const index = items.findIndex((toast) => toast.id === id);
    if (index === -1) {
      return false;
    }
    clearToastTimer(id);
    pausedRemaining.delete(id);
    actions.delete(id);
    items = [...items.slice(0, index), ...items.slice(index + 1)];
    emit();
    return true;
  }

  function schedule(id: string, durationMs: number): void {
    const deadline = now() + durationMs;
    deadlines.set(id, deadline);
    timers.set(
      id,
      setTimer(() => {
        dismissInternal(id);
      }, durationMs),
    );
  }

  function resolveDuration(variant: ToastVariant, options?: ToastShowOptions): number | null {
    if (options !== undefined && options.durationMs !== undefined) {
      return options.durationMs;
    }
    return TOAST_DURATION_MS[variant];
  }

  function show(variant: ToastVariant, message: string, options?: ToastShowOptions): string {
    const id = createId();
    if (items.length >= TOAST_MAX) {
      let replaceableId: string | undefined = undefined;
      for (let index = items.length - 1; index >= 0; index -= 1) {
        if (items[index].variant !== "failure") {
          replaceableId = items[index].id;
          break;
        }
      }
      if (replaceableId !== undefined) {
        dismissInternal(replaceableId);
      } else if (variant !== "failure") {
        return id;
      }
    }
    const item: ToastItem = { id, message: message.trim(), variant };
    if (options?.action !== undefined) {
      item.action = { label: options.action.label };
      actions.set(id, options.action.run);
    }
    items = [item, ...items];
    const duration = resolveDuration(variant, options);
    if (duration !== null && duration > 0) {
      schedule(id, duration);
    }
    emit();
    return id;
  }

  function pause(id: string): void {
    if (!timers.has(id)) {
      return;
    }
    const deadline = deadlines.get(id);
    if (deadline === undefined) {
      return;
    }
    clearToastTimer(id);
    pausedRemaining.set(id, Math.max(0, deadline - now()));
  }

  function resume(id: string): void {
    const remaining = pausedRemaining.get(id);
    if (remaining === undefined) {
      return;
    }
    if (!items.some((toast) => toast.id === id)) {
      pausedRemaining.delete(id);
      return;
    }
    pausedRemaining.delete(id);
    schedule(id, remaining);
  }

  function runAction(id: string): void {
    const run = actions.get(id);
    if (run === undefined) {
      return;
    }
    actions.delete(id);
    run();
    dismissInternal(id);
  }

  function dismissAll(): void {
    if (items.length === 0) {
      return;
    }
    for (const toast of items) {
      clearToastTimer(toast.id);
      pausedRemaining.delete(toast.id);
      actions.delete(toast.id);
    }
    items = [];
    emit();
  }

  return {
    show,
    info: (message: string, showOptions?: ToastShowOptions): string =>
      show("info", message, showOptions),
    success: (message: string, showOptions?: ToastShowOptions): string =>
      show("success", message, showOptions),
    warning: (message: string, showOptions?: ToastShowOptions): string =>
      show("warning", message, showOptions),
    failure: (message: string, showOptions?: ToastShowOptions): string =>
      show("failure", message, showOptions),
    dismiss: (id: string): void => {
      dismissInternal(id);
    },
    dismissAll,
    pause,
    resume,
    runAction,
    toasts: (): ToastItem[] => [...items],
  };
}
