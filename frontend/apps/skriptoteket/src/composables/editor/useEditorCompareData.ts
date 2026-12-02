import { ref, watch, type Ref } from "vue";

import { apiGet, isApiError } from "../../api/client";
import type { components } from "../../api/openapi";
import type { BundleFiles } from "./bundleFiles";
import type { EditorWorkingCopyFields } from "./editorPersistence";
import type { EditorCompareTarget } from "./useEditorCompareState";
import {
  virtualFileTextFromEditorBoot,
  virtualFileTextFromEditorFields,
  type VirtualFileTextMap,
} from "./virtualFiles";

type EditorBootResponse = components["schemas"]["EditorBootResponse"];

export type WorkingCopyProvider = () => Promise<EditorWorkingCopyFields | null>;

export function useEditorCompareData(
  compareTarget: Readonly<Ref<EditorCompareTarget | null>>,
  options: { workingCopyProvider?: WorkingCopyProvider } = {},
) {
  const compareEditor = ref<EditorBootResponse | null>(null);
  const compareFiles = ref<VirtualFileTextMap | null>(null);
  const compareBundleFiles = ref<BundleFiles | null>(null);
  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);

  let requestCounter = 0;

  async function loadTarget(target: EditorCompareTarget | null): Promise<void> {
      requestCounter += 1;
      const requestId = requestCounter;

      compareEditor.value = null;
      compareFiles.value = null;
      compareBundleFiles.value = null;
      errorMessage.value = null;

      if (!target) {
        isLoading.value = false;
        return;
      }

      if (target.kind === "working") {
        const provider = options.workingCopyProvider;
        if (!provider) {
          isLoading.value = false;
          errorMessage.value = "Det finns inget lokalt arbetsexemplar att diffa.";
          return;
        }

        isLoading.value = true;
        try {
          const snapshot = await provider();
          if (requestId !== requestCounter) return;

          if (!snapshot) {
            compareFiles.value = null;
            errorMessage.value = "Det finns inget lokalt arbetsexemplar att diffa.";
          } else {
            compareFiles.value = virtualFileTextFromEditorFields(snapshot);
            compareBundleFiles.value = { ...snapshot.bundleFiles };
          }
        } catch {
          if (requestId !== requestCounter) return;
          compareFiles.value = null;
          compareBundleFiles.value = null;
          errorMessage.value = "Det gick inte att ladda lokalt arbetsexemplar.";
        } finally {
          if (requestId === requestCounter) {
            isLoading.value = false;
          }
        }
        return;
      }

      isLoading.value = true;
      try {
        const response = await apiGet<EditorBootResponse>(
          `/api/v1/editor/tool-versions/${encodeURIComponent(target.versionId)}`,
        );
        if (requestId !== requestCounter) return;
        compareEditor.value = response;
        compareFiles.value = virtualFileTextFromEditorBoot(response);
        compareBundleFiles.value = { ...response.bundle_files };
      } catch (error: unknown) {
        if (requestId !== requestCounter) return;

        compareEditor.value = null;
        compareFiles.value = null;
        compareBundleFiles.value = null;
        if (isApiError(error)) {
          if (error.status === 403) {
            errorMessage.value =
              "Du saknar behörighet att se den här versionen, så den kan inte diffas.";
          } else if (error.status === 404) {
            errorMessage.value = "Versionen hittades inte, så den kan inte diffas.";
          } else {
            errorMessage.value = error.message;
          }
        } else if (error instanceof Error) {
          errorMessage.value = error.message;
        } else {
          errorMessage.value = "Det gick inte att ladda diffversionen.";
        }
      } finally {
        if (requestId === requestCounter) {
          isLoading.value = false;
        }
      }
  }

  watch(compareTarget, (target) => {
    void loadTarget(target);
  }, { immediate: true });

  function retry(): void {
    void loadTarget(compareTarget.value);
  }

  return {
    compareEditor,
    compareFiles,
    compareBundleFiles,
    isLoading,
    errorMessage,
    retry,
  };
}
