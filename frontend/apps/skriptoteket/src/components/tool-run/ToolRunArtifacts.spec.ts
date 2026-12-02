import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

const { saveFromRunArtifact, success, failure } = vi.hoisted(() => ({
  saveFromRunArtifact: vi.fn(),
  success: vi.fn(),
  failure: vi.fn(),
}));
vi.mock("../../composables/vault/useVaultFiles", () => ({
  useVaultFiles: () => ({ saveFromRunArtifact }),
}));
vi.mock("../../stores/toast", () => ({
  useToastStore: () => ({ success, failure }),
}));
vi.mock("../../api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/client")>();
  return { ...original, resolveProtectedApiUrl: (url: string) => url };
});

import ToolRunArtifacts from "./ToolRunArtifacts.vue";

const ARTIFACTS = [
  { artifact_id: "artifact-1", path: "report.pdf", bytes: 2048, download_url: "/api/artifacts/1" },
  { artifact_id: "artifact-2", path: "notes.txt", bytes: 512, download_url: "/api/artifacts/2" },
];

function mountArtifacts() {
  return mount(ToolRunArtifacts, {
    props: { artifacts: ARTIFACTS, runId: "run-1" },
  });
}

describe("ToolRunArtifacts busy save", () => {
  it("renders one shared action button per artifact and saves through it", async () => {
    saveFromRunArtifact.mockResolvedValueOnce(undefined);
    const wrapper = mountArtifacts();

    const buttons = wrapper.findAll('[data-ui="dense-action-button"]');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]!.text()).toBe("Spara i Mina filer");

    await buttons[0]!.trigger("click");
    expect(saveFromRunArtifact).toHaveBeenCalledWith({
      runId: "run-1",
      artifactId: "artifact-1",
      name: "report.pdf",
    });
    await flushPromises();
    expect(success).toHaveBeenCalledWith("Sparade filen i Mina filer.");
    wrapper.unmount();
  });

  it("shows the button busy while the save runs and restores it after", async () => {
    let resolveSave!: () => void;
    saveFromRunArtifact.mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolveSave = resolve; }),
    );
    const wrapper = mountArtifacts();

    await wrapper.findAll('[data-ui="dense-action-button"]')[0]!.trigger("click");
    await nextTick();

    const busyButton = wrapper.findAll('[data-ui="dense-action-button"]')[0]!;
    expect(busyButton.attributes("aria-busy")).toBe("true");
    expect(busyButton.attributes("aria-label")).toContain("Sparar");
    expect((busyButton.element as HTMLButtonElement).disabled).toBe(true);
    // The other artifact's button stays idle while the first one saves.
    expect(wrapper.findAll('[data-ui="dense-action-button"]')[1]!.attributes("aria-busy")).toBeUndefined();

    resolveSave();
    await flushPromises();
    expect(wrapper.find('[data-ui="dense-action-button"][aria-busy="true"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
