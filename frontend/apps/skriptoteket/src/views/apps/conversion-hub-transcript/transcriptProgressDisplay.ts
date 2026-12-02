/**
 * Transcript progress display helpers.
 *
 * Domain purpose:
 *   Convert Sir Convert transcript lifecycle and browser upload progress into
 *   compact teacher-facing models for the Conversion Hub transcript workspace,
 *   which renders them through the shared `UiProgressPanel`.
 *
 * Relationships:
 *   - Used by `TranscriptWorkspaceShell.vue`.
 *   - Keeps display formatting separate from Gateway runtime orchestration.
 */

import type { SirConvertTranscriptJob } from "../../../api/sirConvertGateway";
import type { UiProgressPanelUpload } from "../../../components/ui/shared/components/UiProgressPanel.vue";
import type { TranscriptUploadState } from "./useTranscriptGatewayRuntime";

export const TRANSCRIPT_PROGRESS_STEPS: readonly string[] = [
  "Hittar talare",
  "Skriver ut samtalet",
  "Gör texten klar",
];

type TranscriptProgressStep = "speakers" | "transcription" | "finalizing";

const PROGRESS_STEP_ORDER: readonly TranscriptProgressStep[] = [
  "speakers",
  "transcription",
  "finalizing",
];

export function isUploading(uploadState: TranscriptUploadState): boolean {
  return uploadState.status !== "idle";
}

export function uploadProgressLabel(uploadState: TranscriptUploadState): string {
  if (uploadState.status === "finalizing") {
    return "Skapar transkriberingsjobb.";
  }
  return "Laddar upp inspelningen.";
}

export function transcriptProgressStep(job: SirConvertTranscriptJob | null): TranscriptProgressStep {
  const phase = job?.progress.phase;
  if (phase === "transcribing") return "transcription";
  if (phase === "aligning_segments" || phase === "packaging") return "finalizing";
  return "speakers";
}

export function transcriptProgressStepIndex(job: SirConvertTranscriptJob | null): number | null {
  if (!job) return null;
  return PROGRESS_STEP_ORDER.indexOf(transcriptProgressStep(job));
}

export function transcriptProgressUpload(
  job: SirConvertTranscriptJob | null,
  uploadState: TranscriptUploadState,
): UiProgressPanelUpload | null {
  if (job || !isUploading(uploadState)) return null;
  const percent = uploadState.percentComplete;
  if (percent === null || percent === undefined || percent <= 0) return null;
  const value = Math.max(0, Math.min(100, percent));
  const rounded = Math.round(value);
  const bytes = uploadProgressBytes(uploadState);
  return {
    label: "Uppladdningsprogress",
    value,
    max: 100,
    caption: uploadProgressLabel(uploadState),
    meta: bytes ? `${rounded} % · ${bytes}` : `${rounded} %`,
  };
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} kB`;
  }
  return `${bytes} B`;
}

export function uploadProgressBytes(uploadState: TranscriptUploadState): string | null {
  if (!isUploading(uploadState)) return null;
  if (uploadState.totalBytes !== null) {
    return `${formatBytes(uploadState.loadedBytes)} av ${formatBytes(uploadState.totalBytes)}`;
  }
  return formatBytes(uploadState.loadedBytes);
}
