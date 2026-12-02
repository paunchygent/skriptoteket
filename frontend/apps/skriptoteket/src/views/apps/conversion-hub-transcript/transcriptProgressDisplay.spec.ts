/**
 * Transcript progress display helper specs.
 *
 * Domain purpose:
 *   Prove the running transcript maps Sir Convert phases to the shared
 *   progress panel's 0-based steps, and upload progress to its upload model,
 *   without leaking producer phase names.
 *
 * Relationships:
 *   - Exercises `transcriptProgressDisplay.ts` as a pure unit.
 *   - Complements shell DOM specs that render the shared `UiProgressPanel`.
 */

import { describe, expect, it } from "vitest";

import type {
  SirConvertTranscriptJob,
  SirConvertTranscriptProgressPhase,
} from "../../../api/sirConvertGateway";
import type { TranscriptUploadState } from "./useTranscriptGatewayRuntime";
import {
  TRANSCRIPT_PROGRESS_STEPS,
  transcriptProgressStep,
  transcriptProgressStepIndex,
  transcriptProgressUpload,
  uploadProgressBytes,
} from "./transcriptProgressDisplay";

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

const IDLE_UPLOAD: TranscriptUploadState = {
  loadedBytes: 0,
  percentComplete: null,
  status: "idle",
  totalBytes: null,
};

describe("transcriptProgressDisplay", () => {
  it("names the three teacher-facing steps in order", () => {
    expect([...TRANSCRIPT_PROGRESS_STEPS]).toEqual([
      "Hittar talare",
      "Skriver ut samtalet",
      "Gör texten klar",
    ]);
  });

  it("maps upstream phases to 0-based step indexes", () => {
    expect(transcriptProgressStep(transcriptJob("diarizing"))).toBe("speakers");
    expect(transcriptProgressStepIndex(transcriptJob("diarizing"))).toBe(0);
    expect(transcriptProgressStep(transcriptJob("normalizing_audio"))).toBe("speakers");
    expect(transcriptProgressStepIndex(transcriptJob("normalizing_audio"))).toBe(0);
    expect(transcriptProgressStep(transcriptJob("transcribing"))).toBe("transcription");
    expect(transcriptProgressStepIndex(transcriptJob("transcribing"))).toBe(1);
    expect(transcriptProgressStep(transcriptJob("aligning_segments"))).toBe("finalizing");
    expect(transcriptProgressStepIndex(transcriptJob("aligning_segments"))).toBe(2);
    expect(transcriptProgressStep(transcriptJob("packaging"))).toBe("finalizing");
    expect(transcriptProgressStepIndex(transcriptJob("packaging"))).toBe(2);
  });

  it("returns no current step before a job exists", () => {
    expect(transcriptProgressStepIndex(null)).toBeNull();
  });

  it("builds the upload model while uploading with no job", () => {
    const upload: TranscriptUploadState = {
      loadedBytes: 8 * 1024 * 1024,
      percentComplete: 50,
      status: "uploading",
      totalBytes: 16 * 1024 * 1024,
    };

    expect(transcriptProgressUpload(null, upload)).toEqual({
      label: "Uppladdningsprogress",
      value: 50,
      max: 100,
      caption: "Laddar upp inspelningen.",
      meta: "50 % · 8.0 MB av 16.0 MB",
    });
  });

  it("uses the finalizing caption once the upload hands over to the job queue", () => {
    const upload: TranscriptUploadState = {
      loadedBytes: 16 * 1024 * 1024,
      percentComplete: 100,
      status: "finalizing",
      totalBytes: 16 * 1024 * 1024,
    };

    expect(transcriptProgressUpload(null, upload)?.caption).toBe(
      "Skapar transkriberingsjobb.",
    );
  });

  it("returns no upload model with a job, when idle, or before progress starts", () => {
    expect(transcriptProgressUpload(transcriptJob("transcribing"), IDLE_UPLOAD)).toBeNull();
    expect(transcriptProgressUpload(null, IDLE_UPLOAD)).toBeNull();
    expect(
      transcriptProgressUpload(null, {
        loadedBytes: 0,
        percentComplete: 0,
        status: "uploading",
        totalBytes: 16 * 1024 * 1024,
      }),
    ).toBeNull();
    expect(
      transcriptProgressUpload(null, {
        loadedBytes: 4 * 1024 * 1024,
        percentComplete: null,
        status: "uploading",
        totalBytes: 16 * 1024 * 1024,
      }),
    ).toBeNull();
  });

  it("formats uploaded bytes with the existing byte formatter", () => {
    expect(
      uploadProgressBytes({
        loadedBytes: 8 * 1024 * 1024,
        percentComplete: 50,
        status: "uploading",
        totalBytes: 16 * 1024 * 1024,
      }),
    ).toBe("8.0 MB av 16.0 MB");
    expect(uploadProgressBytes(IDLE_UPLOAD)).toBeNull();
  });
});
