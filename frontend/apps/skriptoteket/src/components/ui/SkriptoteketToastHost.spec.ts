import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import { useToastStore } from "../../stores/toast";
import SkriptoteketToastHost from "./SkriptoteketToastHost.vue";

type MediaListener = (event: { matches: boolean }) => void;

function stubViewport(desktop: boolean) {
  const listeners = new Set<MediaListener>();
  const query = {
    matches: desktop,
    addEventListener: vi.fn((_type: string, listener: MediaListener) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: MediaListener) => {
      listeners.delete(listener);
    }),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return { query, listeners };
}

function mountHost() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(SkriptoteketToastHost, {
    global: { plugins: [pinia], stubs: { teleport: true } },
  });
  return { wrapper, store: useToastStore() };
}

describe("SkriptoteketToastHost", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderedMessages(wrapper: ReturnType<typeof mountHost>["wrapper"]) {
    return wrapper.findAll("article p").map((message) => message.text());
  }

  it("uses top placement on desktop widths", async () => {
    stubViewport(true);
    const { wrapper } = mountHost();
    try {
      useToastStore().info("Hej", { durationMs: 0 });
      await nextTick();

      expect(wrapper.get('[data-ui="toast-host"]').attributes("data-placement")).toBe("top");
      expect(renderedMessages(wrapper)).toEqual(["Hej"]);
    } finally {
      wrapper.unmount();
    }
  });

  it("uses bottom placement on phone widths", async () => {
    stubViewport(false);
    const { wrapper } = mountHost();
    try {
      useToastStore().info("Hej", { durationMs: 0 });
      await nextTick();

      expect(wrapper.get('[data-ui="toast-host"]').attributes("data-placement")).toBe("bottom");
      expect(renderedMessages(wrapper)).toEqual(["Hej"]);
    } finally {
      wrapper.unmount();
    }
  });

  it("passes the store order to the host as is, newest first", async () => {
    stubViewport(true);
    const { wrapper, store } = mountHost();
    try {
      store.info("A", { durationMs: 0 });
      store.info("B", { durationMs: 0 });
      await nextTick();

      expect(store.toasts.map((toast) => toast.message)).toEqual(["B", "A"]);
      expect(renderedMessages(wrapper)).toEqual(["B", "A"]);
    } finally {
      wrapper.unmount();
    }
  });

  it("pauses on hover and resumes when the pointer leaves", async () => {
    stubViewport(true);
    const { wrapper, store } = mountHost();
    try {
      const pause = vi.spyOn(store, "pause");
      const resume = vi.spyOn(store, "resume");
      const id = store.info("Pausbar", { durationMs: 0 });
      await nextTick();

      const article = wrapper.findAll("article")[0];
      await article.trigger("mouseenter");
      expect(pause).toHaveBeenCalledWith(id);

      await article.trigger("mouseleave");
      expect(resume).toHaveBeenCalledWith(id);
    } finally {
      wrapper.unmount();
    }
  });
});
