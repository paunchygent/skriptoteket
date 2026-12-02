/**
 * Transcript retry proof.
 *
 * Domain purpose:
 *   Prove the two transcript failure retries restart the same work with the
 *   same input: a failed transcript restarts transcription, and a failed
 *   speaker-name save persists the same names again.
 */

import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  mountHost,
  resetTranscriptHostHarness,
  saveSpeakerNames,
  startSuccessfulTranscript,
  transcriptHostRuntime,
  transcriptHostSource,
  transcriptSaveMocks,
} from "./ConversionHubTranscriptHost.specSupport";

describe("ConversionHubTranscriptHost retry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetTranscriptHostHarness();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("restarts the same transcription when the failed load retry is clicked", async () => {
    const wrapper = mountHost();
    const runtime = transcriptHostRuntime();
    const source = transcriptHostSource();

    runtime.submitAndPoll.mockImplementationOnce(async () => {
      runtime.status.value = "failed";
      runtime.errorMessage.value =
        "Det gick inte att skapa transkriptet. Kontrollera filen och försök igen.";
      throw new Error("Transcript job failed.");
    });

    await wrapper.get("[data-test='transcript-start']").trigger("click");
    await flushPromises();

    const failed = wrapper.get("[data-test='transcript-failed-surface']");
    expect(failed.attributes("data-ui")).toBe("load-failed");
    expect(failed.text()).toContain("Det gick inte att skapa transkriptet");

    const firstCall = runtime.submitAndPoll.mock.calls[0]?.[0];
    expect(firstCall?.file).toBe(source.selectedTranscriptFile.value?.file);

    runtime.submitAndPoll.mockClear();

    await wrapper.get("[data-ui='load-failed-retry']").trigger("click");
    await flushPromises();

    expect(runtime.submitAndPoll).toHaveBeenCalledTimes(1);
    const retryCall = runtime.submitAndPoll.mock.calls[0]?.[0];
    expect(retryCall?.file).toBe(source.selectedTranscriptFile.value?.file);
    expect(retryCall?.speakerControl).toEqual(firstCall?.speakerControl);
  });

  it("resets to the file choice when retry has no selected file", async () => {
    const wrapper = mountHost();
    const runtime = transcriptHostRuntime();
    const source = transcriptHostSource();

    runtime.submitAndPoll.mockImplementationOnce(async () => {
      runtime.status.value = "failed";
      runtime.errorMessage.value =
        "Det gick inte att skapa transkriptet. Kontrollera filen och försök igen.";
      throw new Error("Transcript job failed.");
    });

    await wrapper.get("[data-test='transcript-start']").trigger("click");
    await flushPromises();

    expect(
      wrapper.find("[data-test='transcript-failed-surface']").exists(),
    ).toBe(true);

    source.selectedTranscriptFile.value = null;
    await flushPromises();

    runtime.submitAndPoll.mockClear();

    await wrapper.get("[data-ui='load-failed-retry']").trigger("click");
    await flushPromises();

    expect(runtime.submitAndPoll).not.toHaveBeenCalled();
    expect(source.resetTranscriptChoices).toHaveBeenCalled();
  });

  it("saves the same speaker names again when the failed save action is clicked", async () => {
    transcriptSaveMocks.updateConversionHubTranscriptSpeakerOverlays.mockRejectedValueOnce(
      new Error("save failed"),
    );

    const wrapper = mountHost();
    await startSuccessfulTranscript(wrapper);
    await saveSpeakerNames(wrapper);

    const failedSave = wrapper.find(
      "[data-test='transcript-speaker-overlay-state'] [data-save-status='failed']",
    );
    expect(failedSave.exists()).toBe(true);

    const callsBeforeRetry =
      transcriptSaveMocks.updateConversionHubTranscriptSpeakerOverlays.mock
        .calls.length;
    expect(callsBeforeRetry).toBeGreaterThan(0);

    await wrapper
      .get(
        "[data-test='transcript-speaker-overlay-state'] [data-save-status='failed'] [data-ui='system-message-action']",
      )
      .trigger("click");
    await flushPromises();

    expect(
      transcriptSaveMocks.updateConversionHubTranscriptSpeakerOverlays.mock
        .calls.length,
    ).toBe(callsBeforeRetry + 1);
    expect(
      wrapper.get("[data-test='transcript-speaker-overlay-state']").text(),
    ).toContain("Namnen är sparade");
  });
});
