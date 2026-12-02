import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { useToastStore } from "./toast";

describe("useToastStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("dismisses info and success toasts after 5 s", () => {
    const store = useToastStore();
    store.info("Info");
    store.success("Bra");

    expect(store.toasts).toHaveLength(2);

    vi.advanceTimersByTime(4_999);
    expect(store.toasts).toHaveLength(2);

    vi.advanceTimersByTime(1);
    expect(store.toasts).toHaveLength(0);
  });

  it("dismisses warning toasts after 8 s", () => {
    const store = useToastStore();
    store.warning("Varning");

    vi.advanceTimersByTime(7_999);
    expect(store.toasts).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(store.toasts).toHaveLength(0);
  });

  it("keeps failure toasts until dismissed", () => {
    const store = useToastStore();
    const id = store.failure("Fel");

    vi.advanceTimersByTime(60_000);
    expect(store.toasts.map((toast) => toast.id)).toEqual([id]);

    store.dismiss(id);
    expect(store.toasts).toHaveLength(0);
  });

  it("pauses the timer on pause and restarts it on resume", () => {
    const store = useToastStore();
    const id = store.info("Pausbar");

    vi.advanceTimersByTime(4_000);
    store.pause(id);

    vi.advanceTimersByTime(10_000);
    expect(store.toasts.map((toast) => toast.id)).toEqual([id]);

    store.resume(id);

    vi.advanceTimersByTime(999);
    expect(store.toasts).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(store.toasts).toHaveLength(0);
  });

  it("runs the action once and dismisses the toast", () => {
    const store = useToastStore();
    const run = vi.fn();
    const id = store.info("Med åtgärd", { action: { label: "Försök igen", run } });

    store.runAction(id);
    store.runAction(id);

    expect(run).toHaveBeenCalledTimes(1);
    expect(store.toasts).toHaveLength(0);
  });

  it("keeps at most 3 toasts and drops the oldest first", () => {
    const store = useToastStore();
    store.info("A", { durationMs: 0 });
    store.info("B", { durationMs: 0 });
    store.info("C", { durationMs: 0 });

    expect(store.toasts.map((toast) => toast.message)).toEqual(["C", "B", "A"]);

    store.info("D", { durationMs: 0 });

    expect(store.toasts).toHaveLength(3);
    expect(store.toasts.map((toast) => toast.message)).toEqual(["D", "C", "B"]);
  });

  it("dismisses a single toast and clears the rest with dismissAll", () => {
    const store = useToastStore();
    const id = store.info("Kvar", { durationMs: 0 });
    store.success("Bort", { durationMs: 0 });

    store.dismiss(id);
    expect(store.toasts.map((toast) => toast.message)).toEqual(["Bort"]);

    store.dismissAll();
    expect(store.toasts).toHaveLength(0);
  });
});
