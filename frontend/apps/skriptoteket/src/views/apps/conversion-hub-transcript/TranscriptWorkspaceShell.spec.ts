/**
 * Transcript workspace shell specs.
 *
 * Domain purpose:
 *   Prove transcript progress and result surfaces stay teacher-facing even
 *   when upstream lifecycle data contains internal phase names.
 *
 * Relationships:
 *   - Exercises `TranscriptWorkspaceShell.vue` as a DOM boundary.
 *   - Complements Gateway parser proof in `transcriptClient.spec.ts`.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import TranscriptWorkspaceShell from "./TranscriptWorkspaceShell.vue";
import type {
  SirConvertTranscriptJob,
  SirConvertTranscriptProgressPhase,
} from "../../../api/sirConvertGateway";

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

describe("TranscriptWorkspaceShell", () => {
  it("renders direct upload intent copy before a source is selected", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: false,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        runtimeStatus: "idle",
        saveErrorMessage: null,
        saveStatus: "idle",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: null,
        transcriptFileError: null,
      },
    });

    expect(wrapper.text()).toContain(
      "Ladda upp en ljudfil eller en video som du vill ha transkriberad.",
    );
  });

  it("maps upstream progress phases to safe teacher-facing progress copy", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: false,
        canSaveTranscript: false,
        currentJob: transcriptJob("normalizing_audio"),
        errorMessage: null,
        runtimeStatus: "running",
        saveErrorMessage: null,
        saveStatus: "idle",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: null,
        transcriptFileError: null,
      },
    });

    const panel = wrapper.findComponent({ name: "UiProgressPanel" });
    expect(panel.exists()).toBe(true);
    expect(panel.props("title")).toBe("Vi skapar ditt transkript");
    expect(panel.props("steps")).toEqual([
      "Hittar talare",
      "Skriver ut samtalet",
      "Gör texten klar",
    ]);
    expect(panel.props("currentStep")).toBe(0);
    expect(wrapper.text()).not.toContain("sidecar");
    expect(wrapper.text()).not.toContain("model");
    expect(wrapper.text()).not.toContain("pyannote");
    expect(wrapper.text()).not.toContain("normalizing_audio");
  });

  it("renders stable running progress from the Gateway snapshot", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: false,
        canSaveTranscript: false,
        currentJob: transcriptJob("transcribing"),
        errorMessage: null,
        runtimeStatus: "running",
        saveErrorMessage: null,
        saveStatus: "idle",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: null,
        transcriptFileError: null,
      },
    });

    const panel = wrapper.findComponent({ name: "UiProgressPanel" });
    expect(panel.exists()).toBe(true);
    expect(panel.props("currentStep")).toBe(1);
    expect(wrapper.text()).toContain("Skriver ut samtalet");
    expect(wrapper.text()).not.toContain("Vi arbetar med ljudet.");
    expect(wrapper.text()).not.toContain("Transkriptet visas automatiskt när det är klart.");
    expect(wrapper.find("[data-ui='loading-line']").exists()).toBe(false);
  });

  it("renders upload progress before Sir Convert returns a job id", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: false,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        runtimeStatus: "running",
        saveErrorMessage: null,
        saveStatus: "idle",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: null,
        transcriptFileError: null,
        uploadState: {
          loadedBytes: 8 * 1024 * 1024,
          percentComplete: 50,
          status: "uploading",
          totalBytes: 16 * 1024 * 1024,
        },
      },
    });

    const panel = wrapper.findComponent({ name: "UiProgressPanel" });
    expect(panel.exists()).toBe(true);
    expect(panel.props("currentStep")).toBeNull();
    expect(panel.props("upload")).toEqual({
      label: "Uppladdningsprogress",
      value: 50,
      max: 100,
      caption: "Laddar upp inspelningen.",
      meta: "50 % · 8.0 MB av 16.0 MB",
    });
    expect(wrapper.find("[data-test='transcript-abort-state']").exists()).toBe(false);
  });

  it("renders abort pending and failure feedback without ending the running surface", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: {
          message: "Det gick inte att avbryta. Transkriberingen fortsätter.",
          status: "failed",
        },
        canEditSpeakerOverlays: false,
        canSaveTranscript: false,
        currentJob: transcriptJob("transcribing"),
        errorMessage: null,
        runtimeStatus: "running",
        saveErrorMessage: null,
        saveStatus: "idle",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: null,
        transcriptFileError: null,
      },
    });

    expect(wrapper.find("[data-test='transcript-running-surface']").exists()).toBe(true);
    const abort = wrapper.get("[data-test='transcript-abort-state']");
    expect(abort.text()).toContain(
      "Det gick inte att avbryta. Transkriberingen fortsätter.",
    );
    expect(abort.attributes("role")).toBe("status");
    expect(abort.attributes("aria-live")).toBe("polite");
  });

  it("renders the failed transcript through the shared load failure with retry", async () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: false,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: "Det gick inte att skapa transkriptet. Kontrollera filen och försök igen.",
        runtimeStatus: "failed",
        saveErrorMessage: null,
        saveStatus: "idle",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: null,
        transcriptFileError: null,
      },
    });

    const failed = wrapper.get("[data-test='transcript-failed-surface']");
    expect(failed.attributes("data-ui")).toBe("load-failed");
    expect(failed.text()).toContain(
      "Det gick inte att skapa transkriptet. Kontrollera filen och försök igen.",
    );

    await wrapper.get("[data-ui='load-failed-retry']").trigger("click");

    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("emits speaker overlay retry from the failed save action", async () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: true,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        runtimeStatus: "succeeded",
        saveErrorMessage: null,
        saveStatus: "saved",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [
          { canonical_speaker_label: "SPEAKER_00", display_name: "Anna Andersson" },
        ],
        speakerOverlayErrorMessage: "Namnen kunde inte sparas.",
        speakerOverlayStatus: "failed",
        transcript: {
          schemaVersion: "transcript_json_v1",
          transcriptText: "Hej.",
          segments: [
            {
              id: "seg_1",
              startSeconds: 0,
              endSeconds: 1,
              speakerLabel: "SPEAKER_00",
              text: "Hej.",
            },
          ],
        },
        transcriptFileError: null,
      },
    });

    await wrapper
      .get("[data-save-status='failed'] [data-ui='system-message-action']")
      .trigger("click");

    expect(wrapper.emitted("speakerOverlayRetry")).toHaveLength(1);
  });

  it("emits retry when automatic transcript persistence fails", async () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: false,
        canSaveTranscript: true,
        currentJob: null,
        errorMessage: null,
        runtimeStatus: "succeeded",
        saveErrorMessage: "Transkriptet kunde inte sparas. Försök igen.",
        saveStatus: "failed",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: {
          schemaVersion: "transcript_json_v1",
          transcriptText: "Hej.",
          segments: [
            {
              id: "seg_1",
              startSeconds: 0,
              endSeconds: 1,
              speakerLabel: "SPEAKER_00",
              text: "Hej.",
            },
          ],
        },
        transcriptFileError: null,
      },
    });

    await wrapper
      .get("[data-save-status='failed'] [data-ui='system-message-action']")
      .trigger("click");

    expect(wrapper.emitted("saveTranscript")).toHaveLength(1);
    expect(wrapper.get("[data-test='transcript-save-state']").text()).toContain(
      "Transkriptet kunde inte sparas",
    );
    expect(wrapper.find("[data-test='transcript-save-button']").exists()).toBe(false);
  });

  it("shows automatic saved state without a duplicate manual save control", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: false,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        runtimeStatus: "succeeded",
        saveErrorMessage: null,
        saveStatus: "saved",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: {
          schemaVersion: "transcript_json_v1",
          transcriptText: "Hej.",
          segments: [
            {
              id: "seg_1",
              startSeconds: 0,
              endSeconds: 1,
              speakerLabel: "SPEAKER_00",
              text: "Hej.",
            },
          ],
        },
        transcriptFileError: null,
      },
    });

    expect(wrapper.get("[data-test='transcript-save-state']").text()).toContain(
      "Sparat automatiskt",
    );
    expect(wrapper.find("[data-test='transcript-save-button']").exists()).toBe(false);
  });

  it("renders editable speaker overlays over saved transcript segments", async () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: true,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        runtimeStatus: "succeeded",
        saveErrorMessage: null,
        saveStatus: "saved",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [
          { canonical_speaker_label: "SPEAKER_00", display_name: "Anna Andersson" },
        ],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "idle",
        transcript: {
          schemaVersion: "transcript_json_v1",
          transcriptText: "Hej. Välkomna.",
          segments: [
            {
              id: "seg_1",
              startSeconds: 0,
              endSeconds: 1,
              speakerLabel: "SPEAKER_00",
              text: "Hej.",
            },
            {
              id: "seg_2",
              startSeconds: 1,
              endSeconds: 2,
              speakerLabel: "SPEAKER_01",
              text: "Välkomna.",
            },
          ],
        },
        transcriptFileError: null,
      },
    });

    expect(wrapper.text()).toContain("Anna Andersson");
    expect(wrapper.text()).toContain("SPEAKER_01");
    expect(wrapper.get("[data-test='transcript-speaker-overlay-state']").text()).toContain(
      "Fyll i namn för alla talare",
    );
    expect(wrapper.find("[data-test='transcript-speaker-overlays-save']").exists()).toBe(false);

    await wrapper
      .get<HTMLInputElement>("[data-test='transcript-speaker-name-SPEAKER_01']")
      .setValue("Bo Berg");

    expect(wrapper.emitted("speakerOverlayChanged")).toEqual([["SPEAKER_01", "Bo Berg"]]);
  });

  it("renders speaker-name loading through the shared loading line", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: true,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        runtimeStatus: "succeeded",
        saveErrorMessage: null,
        saveStatus: "saved",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "loading",
        transcript: {
          schemaVersion: "transcript_json_v1",
          transcriptText: "Hej.",
          segments: [
            {
              id: "seg_1",
              startSeconds: 0,
              endSeconds: 1,
              speakerLabel: "SPEAKER_00",
              text: "Hej.",
            },
          ],
        },
        transcriptFileError: null,
      },
    });

    expect(
      wrapper
        .get("[data-test='transcript-speaker-overlay-state']")
        .findComponent({ name: "UiLoadingLine" })
        .props("label"),
    ).toBe("Hämtar namn");
  });

  it("emits selected formatter actions without rendering producer artifact rows", async () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: true,
        canRequestFormatterExport: true,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        formatterExportArtifacts: [],
        formatterExportErrorMessage: null,
        formatterExportStatus: "not_requested",
        runtimeStatus: "succeeded",
        saveErrorMessage: null,
        saveStatus: "saved",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [
          { canonical_speaker_label: "SPEAKER_00", display_name: "Anna Andersson" },
        ],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "saved",
        transcript: {
          schemaVersion: "transcript_json_v1",
          transcriptText: "Hej.",
          segments: [
            {
              id: "seg_1",
              startSeconds: 0,
              endSeconds: 1,
              speakerLabel: "SPEAKER_00",
              text: "Hej.",
            },
          ],
        },
        transcriptFileError: null,
      },
    });

    await wrapper.get("[data-test='transcript-download-selected-format']").trigger("click");
    await wrapper.get("[data-test='transcript-save-selected-format']").trigger("click");

    expect(wrapper.emitted("downloadFormatterArtifact")?.[0]?.[0]).toBe("txt");
    expect(wrapper.emitted("saveFormatterArtifact")?.[0]?.[0]).toBe("txt");
    expect(wrapper.find("[data-test='transcript-download-artifact-transcript_txt']").exists()).toBe(
      false,
    );
    expect(wrapper.find("[data-test='transcript-save-artifact-transcript_txt']").exists()).toBe(
      false,
    );
    await wrapper.setProps({
      canRequestFormatterExport: false,
      formatterExportArtifacts: [
        {
          artifact_key: "transcript_txt",
          content_type: "text/plain",
          filename: "transcript_txt.txt",
          requested_artifact: "txt",
          size_bytes: 12,
        },
      ],
      formatterExportStatus: "succeeded",
    });

    expect(wrapper.get("[data-test='transcript-formatter-export-state']").text()).toContain(
      "Filer är klara",
    );
    expect(wrapper.text()).toContain("TXT");
    expect(wrapper.find("a[download]").exists()).toBe(false);

    const download = wrapper.get("[data-test='transcript-download-selected-format']");
    const save = wrapper.get("[data-test='transcript-save-selected-format']");
    expect(download.attributes("disabled")).toBeUndefined();
    expect(save.attributes("disabled")).toBeUndefined();

    await download.trigger("click");
    await save.trigger("click");

    expect(wrapper.emitted("downloadFormatterArtifact")?.[1]?.[0]).toBe("txt");
    expect(wrapper.emitted("saveFormatterArtifact")?.[1]?.[0]).toBe("txt");
  });

  it("shows selected-format action progress without per-artifact controls", () => {
    const wrapper = mount(TranscriptWorkspaceShell, {
      props: {
        abortState: { message: null, status: "idle" },
        canEditSpeakerOverlays: true,
        canRequestFormatterExport: false,
        canSaveTranscript: false,
        currentJob: null,
        errorMessage: null,
        formatterArtifactActionStates: {
          transcript_txt: {
            download: "idle",
            save: "running",
            savedFilename: null,
          },
        },
        formatterExportArtifacts: [
          {
            artifact_key: "transcript_txt",
            content_type: "text/plain",
            filename: "transcript_txt.txt",
            requested_artifact: "txt",
            size_bytes: 12,
          },
        ],
        formatterExportErrorMessage: null,
        formatterExportStatus: "succeeded",
        runtimeStatus: "succeeded",
        saveErrorMessage: null,
        saveStatus: "saved",
        selectedTranscriptFile: null,
        speakerOverlayEntries: [
          { canonical_speaker_label: "SPEAKER_00", display_name: "Anna Andersson" },
        ],
        speakerOverlayErrorMessage: null,
        speakerOverlayStatus: "saved",
        transcript: {
          schemaVersion: "transcript_json_v1",
          transcriptText: "Hej.",
          segments: [
            {
              id: "seg_1",
              startSeconds: 0,
              endSeconds: 1,
              speakerLabel: "SPEAKER_00",
              text: "Hej.",
            },
          ],
        },
        transcriptFileError: null,
      },
    });

    expect(wrapper.get("[data-test='transcript-download-selected-format']").text()).toBe(
      "Ladda ner",
    );
    expect(wrapper.get("[data-test='transcript-save-selected-format']").text()).toBe(
      "Mina filer",
    );
    expect(
      wrapper.get("[data-test='transcript-save-selected-format']").attributes("disabled"),
    ).toBe("");
    expect(wrapper.find("[data-test='transcript-download-artifact-transcript_txt']").exists()).toBe(
      false,
    );
    expect(
      wrapper
        .get("[data-test='transcript-formatter-export-state']")
        .findComponent({ name: "UiLoadingLine" })
        .props("label"),
    ).toBe("Sparar i Mina filer");
  });
});
