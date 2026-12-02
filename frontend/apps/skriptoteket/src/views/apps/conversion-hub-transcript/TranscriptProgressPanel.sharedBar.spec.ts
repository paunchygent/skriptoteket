/**
 * Transcript progress panel: the direct upload phase renders the shared
 * determinate bar (TASK-SKRIPT-REP-0077 consumer sync).
 *
 * Expected behavior:
 *   - An active upload with a meaningful percent shows one progressbar with
 *     max 100, the fractional upload value, and the rounded adjacent label.
 *   - No determinate bar appears once the server job owns the surface, or
 *     when no meaningful upload percent exists.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import type {
  SirConvertTranscriptJob,
  SirConvertTranscriptProgressPhase,
} from "../../../api/sirConvertGateway";
import TranscriptProgressPanel from "./TranscriptProgressPanel.vue";

function transcriptJob(phase: SirConvertTranscriptProgressPhase): SirConvertTranscriptJob {
  return {
    jobId: "job_transcript_1",
    progress: {
      audioPipelineEtaSeconds: null,
      audioPipelinePercentComplete: null,
      currentChunkIndex: 1,
      currentPhaseStartedAt: "2026-06-13T08:14:00Z",
      lastHeartbeatAt: "2026-06-13T08:15:30Z",
      percentComplete: 35,
      phase,
      phaseTimingsMs: {
        chunk_total_ms: 32000,
        conversion_total_ms: 45000,
      },
      processedMediaSeconds: 42,
      status: "running",
      totalChunks: 3,
      totalMediaSeconds: 120,
    },
    status: "running",
  };
}

function mountPanel(options: {
  currentJob: SirConvertTranscriptJob | null;
  uploadState: {
    status: "idle" | "uploading" | "finalizing";
    loadedBytes: number;
    totalBytes: number | null;
    percentComplete: number | null;
  };
}) {
  return mount(TranscriptProgressPanel, {
    props: {
      abortState: { message: null, status: "idle" },
      currentJob: options.currentJob,
      uploadState: options.uploadState,
    },
  });
}

describe("TranscriptProgressPanel shared bar", () => {
  it("shows a determinate bar at max 100 with the fractional upload value and a rounded label", () => {
    const wrapper = mountPanel({
      currentJob: null,
      uploadState: {
        loadedBytes: 6789120,
        percentComplete: 42.4,
        status: "uploading",
        totalBytes: 16000000,
      },
    });

    const bars = wrapper.findAll('[role="progressbar"]');
    expect(bars).toHaveLength(1);
    const bar = bars[0]!;
    expect(bar.attributes("aria-valuemax")).toBe("100");
    expect(bar.attributes("aria-valuenow")).toBe("42.4");
    expect(bar.attributes("aria-label")).toBe("Uppladdningsprogress");
    expect(wrapper.get('[data-test="transcript-progress-percent"]').text()).toContain("42 %");
  });

  it("shows no determinate bar once the server job owns the surface", () => {
    const wrapper = mountPanel({
      currentJob: transcriptJob("transcribing"),
      uploadState: {
        loadedBytes: 8000000,
        percentComplete: 50,
        status: "uploading",
        totalBytes: 16000000,
      },
    });

    expect(wrapper.findAll('[role="progressbar"]')).toHaveLength(0);
    expect(wrapper.find('[data-test="transcript-progress-percent"]').exists()).toBe(false);
  });

  it("shows no determinate bar without a meaningful upload percent", () => {
    const idle = mountPanel({
      currentJob: null,
      uploadState: { loadedBytes: 0, percentComplete: null, status: "idle", totalBytes: null },
    });
    expect(idle.findAll('[role="progressbar"]')).toHaveLength(0);

    const zero = mountPanel({
      currentJob: null,
      uploadState: {
        loadedBytes: 0,
        percentComplete: 0,
        status: "uploading",
        totalBytes: 16000000,
      },
    });
    expect(zero.findAll('[role="progressbar"]')).toHaveLength(0);

    const unknown = mountPanel({
      currentJob: null,
      uploadState: {
        loadedBytes: 1024,
        percentComplete: null,
        status: "uploading",
        totalBytes: null,
      },
    });
    expect(unknown.findAll('[role="progressbar"]')).toHaveLength(0);
  });
});
