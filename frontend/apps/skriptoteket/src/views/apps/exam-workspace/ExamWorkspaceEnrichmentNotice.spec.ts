/**
 * Exam workspace enrichment notice (TASK-SKRIPT-REP-0078, S03/S05).
 *
 * Expected behavior:
 *   The notice under the header shows the enrichment outcome, a loading
 *   line while suggestions wait or run, or the failed lost-job lookup with
 *   a `Försök igen` action that reruns the session's lookup. It renders
 *   nothing while neither a message nor a lookup error is set.
 */

import { mount } from "@vue/test-utils";
import { computed, ref } from "vue";
import { describe, expect, it, vi } from "vitest";

import ExamWorkspaceEnrichmentNotice from "./ExamWorkspaceEnrichmentNotice.vue";
import type { useExamWorkspaceEnrichment } from "./useExamWorkspaceEnrichment";

type EnrichmentSession = ReturnType<typeof useExamWorkspaceEnrichment>;

function makeEnrichment(session: {
  message: string | null;
  lookupError: string | null;
  state: "queued" | "running" | "succeeded" | "failed" | "not_eligible" | null;
  retry: () => Promise<void>;
}): EnrichmentSession {
  const message = ref(session.message);
  const lookupError = ref(session.lookupError);
  const status = computed(() => (session.state === null ? null : { state: session.state }));
  return {
    enrichmentLookupError: computed(() => lookupError.value),
    enrichmentMessage: computed(() => message.value),
    enrichmentStatus: status,
    isEnrichmentPending: computed(() => false),
    isRequesting: computed(() => false),
    requestSuggestionForItem: () => Promise.resolve(),
    requestSuggestionsForAll: () => Promise.resolve(),
    retryEnrichmentLookup: session.retry,
  } as unknown as EnrichmentSession;
}

describe("ExamWorkspaceEnrichmentNotice", () => {
  it("shows a queued wait as a loading line without an ellipsis", () => {
    const wrapper = mount(ExamWorkspaceEnrichmentNotice, {
      props: {
        enrichment: makeEnrichment({
          message: "Facitförslagen väntar på tur.",
          lookupError: null,
          state: "queued",
          retry: () => Promise.resolve(),
        }),
      },
    });

    const line = wrapper.get('[data-test="exam-workspace-enrichment-message"]');
    expect(line.attributes("data-ui")).toBe("loading-line");
    expect(wrapper.findComponent({ name: "UiLoadingLine" }).props("label")).toBe(
      "Facitförslagen väntar på tur",
    );
    expect(line.text()).not.toContain("…");
    wrapper.unmount();
  });

  it("shows a running wait as a loading line without an ellipsis", () => {
    const wrapper = mount(ExamWorkspaceEnrichmentNotice, {
      props: {
        enrichment: makeEnrichment({
          message: "Facitförslagen tas fram …",
          lookupError: null,
          state: "running",
          retry: () => Promise.resolve(),
        }),
      },
    });

    expect(wrapper.findComponent({ name: "UiLoadingLine" }).props("label")).toBe(
      "Facitförslagen tas fram",
    );
    wrapper.unmount();
  });

  it("shows the lookup error as a failure message with a retry that reruns the session lookup", async () => {
    const retry = vi.fn(() => Promise.resolve());
    const wrapper = mount(ExamWorkspaceEnrichmentNotice, {
      props: {
        enrichment: makeEnrichment({
          message: null,
          lookupError: "Kunde inte hämta väntande facitförslag.",
          state: null,
          retry,
        }),
      },
    });

    const message = wrapper.get('[data-test="exam-workspace-enrichment"] [data-ui="system-message"]');
    expect(message.attributes("role")).toBe("alert");
    expect(wrapper.get('[data-test="exam-workspace-enrichment-lookup-error"]').text()).toBe(
      "Kunde inte hämta väntande facitförslag.",
    );
    const action = wrapper.get('[data-ui="system-message-action"]');
    expect(action.text()).toBe("Försök igen");

    await action.trigger("click");
    expect(retry).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it("shows a suggestion outcome as an informational message", () => {
    const wrapper = mount(ExamWorkspaceEnrichmentNotice, {
      props: {
        enrichment: makeEnrichment({
          message: "3 facitförslag har lagts in på frågorna.",
          lookupError: null,
          state: "succeeded",
          retry: () => Promise.resolve(),
        }),
      },
    });

    const message = wrapper.get('[data-test="exam-workspace-enrichment"] [data-ui="system-message"]');
    expect(message.attributes("role")).toBe("status");
    expect(wrapper.get('[data-test="exam-workspace-enrichment-message"]').text()).toBe(
      "3 facitförslag har lagts in på frågorna.",
    );
    wrapper.unmount();
  });

  it("renders nothing while neither message nor error is set", () => {
    const wrapper = mount(ExamWorkspaceEnrichmentNotice, {
      props: {
        enrichment: makeEnrichment({
          message: null,
          lookupError: null,
          state: null,
          retry: () => Promise.resolve(),
        }),
      },
    });

    expect(wrapper.find('[data-test="exam-workspace-enrichment"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
