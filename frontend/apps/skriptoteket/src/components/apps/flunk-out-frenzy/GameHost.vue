<script setup lang="ts">
/**
 * Flunk-Out Frenzy game host.
 *
 * This component owns the dedicated runtime mounting surface and the shell-to-
 * runtime seam. Vue mirrors HUD state and overlay messaging only, while the
 * runtime mounts its renderer and audio adapters behind this host surface.
 */

import { computed, onBeforeUnmount, onMounted, ref } from "vue";

import { loadGameRuntime } from "./game/core/loadGameRuntime";
import { UiLoadFailed } from "../../ui";
import {
  createInitialHudSnapshot,
  type RuntimeCommand,
  type GameLaunchTraceArtifactDebugPayload,
  type GameLauncherDebugSnapshot,
} from "./game/core/runtimeTypes";
import { KeyboardInputController } from "./game/input/KeyboardInputController";
import type { MachineEvent } from "./game/physics/physicsTypes";
import {
  type GameRuntimeLoadState,
  labelGameSessionStatus,
  type GameHostApi,
  type GameHudSnapshot,
  type GameRuntimeFactory,
  type GameRuntimeLike,
} from "./gameHostTypes";

const props = withDefaults(defineProps<{
  title: string;
  audioEnabled?: boolean;
  runtimeFactory?: GameRuntimeFactory;
}>(), {
  audioEnabled: true,
  runtimeFactory: undefined,
});

const emit = defineEmits<{
  hudChange: [hud: GameHudSnapshot];
  bootError: [message: string | null];
  loadStateChange: [state: GameRuntimeLoadState];
}>();

const hostElement = ref<HTMLDivElement | null>(null);
const hudSnapshot = ref<GameHudSnapshot>(createInitialHudSnapshot());
const runtimeLoadState = ref<GameRuntimeLoadState>("idle");
const runtimeError = ref<string | null>(null);
let runtime: GameRuntimeLike | null = null;
let keyboardController: KeyboardInputController | null = null;
let unsubscribeHud: (() => void) | null = null;
let runtimeCreation: Promise<GameRuntimeLike | null> | null = null;
let disposed = false;

interface FlunkOutFrenzyDebugHandle {
  injectMachineEvents(events: MachineEvent[]): void;
  hud(): GameHudSnapshot;
  launcherTelemetry(): GameLauncherDebugSnapshot | null;
  buildLaunchToDropTraceArtifact(): Promise<GameLaunchTraceArtifactDebugPayload>;
  enqueueCommand(command: RuntimeCommand): void;
  restartRuntime(): void;
}

declare global {
  interface Window {
    __FOF_DEBUG__?: FlunkOutFrenzyDebugHandle;
  }
}

const bootErrorMessage = computed(() =>
  runtimeError.value
    ? `Spelmotorn kunde inte starta: ${runtimeError.value}`
    : "Spelmotorn kunde inte starta.",
);

const statusLabel = computed(() => {
  if (runtimeError.value) {
    return "Startfel";
  }
  if (runtimeLoadState.value === "loading") {
    return "Startar";
  }
  return labelGameSessionStatus(hudSnapshot.value.status);
});

function updateLoadState(nextState: GameRuntimeLoadState): void {
  if (runtimeLoadState.value === nextState) {
    return;
  }

  runtimeLoadState.value = nextState;
  emit("loadStateChange", nextState);
}

async function ensureRuntimeReady(): Promise<GameRuntimeLike | null> {
  if (runtime) {
    updateLoadState("ready");
    return runtime;
  }

  if (runtimeCreation) {
    return runtimeCreation;
  }

  const mountedHost = hostElement.value;
  if (!mountedHost) {
    return null;
  }

  runtimeError.value = null;
  emit("bootError", null);
  updateLoadState("loading");

  const createRuntime = props.runtimeFactory ?? loadGameRuntime;
  runtimeCreation = createRuntime({ audioEnabled: props.audioEnabled })
    .then((createdRuntime) => {
      runtimeCreation = null;

      if (disposed || hostElement.value !== mountedHost) {
        createdRuntime.dispose();
        return null;
      }

      runtime = createdRuntime;
      createdRuntime.mount(mountedHost);
      unsubscribeHud = createdRuntime.subscribeHud((nextHud) => {
        hudSnapshot.value = nextHud;
        emit("hudChange", nextHud);
      });

      keyboardController = new KeyboardInputController(createdRuntime, window, mountedHost);
      keyboardController.attach();

      if (import.meta.env.DEV) {
        window.__FOF_DEBUG__ = {
          injectMachineEvents(events: MachineEvent[]) {
            createdRuntime.injectMachineEventsForDebug?.(events);
          },
          hud() {
            return hudSnapshot.value;
          },
          launcherTelemetry() {
            return createdRuntime.debugLauncherTelemetry?.() ?? null;
          },
          buildLaunchToDropTraceArtifact() {
            if (typeof createdRuntime.buildLaunchToDropTraceArtifactForDebug !== "function") {
              return Promise.reject(new Error("Runtime does not support launch trace proof debug."));
            }
            return createdRuntime.buildLaunchToDropTraceArtifactForDebug();
          },
          enqueueCommand(command: RuntimeCommand) {
            createdRuntime.enqueueCommand(command);
          },
          restartRuntime() {
            createdRuntime.restart();
          },
        };
      }

      updateLoadState("ready");
      return createdRuntime;
    })
    .catch((error: unknown) => {
      runtimeCreation = null;
      runtimeError.value = error instanceof Error
        ? error.message
        : "Spelmotorn kunde inte starta.";
      updateLoadState("error");
      emit("bootError", runtimeError.value);
      console.error("Failed to initialize Flunk-Out Frenzy runtime.", error);
      return null;
    });

  return runtimeCreation;
}

async function startGame(): Promise<void> {
  const currentRuntime = await ensureRuntimeReady();
  currentRuntime?.start();
}

function pauseGame(): void {
  if (runtimeLoadState.value !== "ready") {
    return;
  }

  runtime?.pause();
}

function resumeGame(): void {
  if (runtimeLoadState.value !== "ready") {
    return;
  }

  runtime?.resume();
}

async function restartGame(): Promise<void> {
  if (runtimeLoadState.value !== "ready") {
    return;
  }

  runtime?.restart();
}

function setMuted(nextMuted: boolean): void {
  if (runtimeLoadState.value !== "ready") {
    return;
  }

  runtime?.setMuted(nextMuted);
}

onMounted(() => {
  disposed = false;
  runtimeError.value = null;
  updateLoadState("idle");
  emit("bootError", null);
  emit("hudChange", hudSnapshot.value);
});

onBeforeUnmount(() => {
  disposed = true;
  keyboardController?.detach();
  keyboardController = null;
  unsubscribeHud?.();
  unsubscribeHud = null;
  runtime?.dispose();
  runtime = null;
  runtimeCreation = null;

  if (import.meta.env.DEV) {
    delete window.__FOF_DEBUG__;
  }
});

defineExpose<GameHostApi>({
  startGame,
  pauseGame,
  resumeGame,
  restartGame,
  setMuted,
});
</script>

<template>
  <section class="fof-host">
    <div
      ref="hostElement"
      :aria-label="`${props.title} playfield`"
      data-test="runtime-host-placeholder"
      :data-runtime-load-state="runtimeLoadState"
      class="fof-host__playfield"
      tabindex="0"
    >
      <div class="fof-host__backdrop" />
      <div class="fof-host__glass" />
      <div class="fof-host__scanline" />

      <div class="fof-host__edge fof-host__edge--top">
        <span>Prototype alpha</span>
        <span>{{ statusLabel }}</span>
      </div>

      <div
        v-if="runtimeError"
        data-test="runtime-error"
        class="fof-host__load-failed"
      >
        <UiLoadFailed
          :message="bootErrorMessage"
          @retry="void startGame()"
        />
      </div>

      <div
        v-else-if="hudSnapshot.status === 'game-over'"
        class="fof-host__message"
      >
        <p>Game over</p>
        <span>Starta om för nästa omgång.</span>
      </div>

      <div
        v-else-if="runtimeLoadState === 'loading'"
        class="fof-host__message fof-host__message--subtle"
      >
        <p>Startar fysiken</p>
        <span>Laddar renderare, ljud och spelregler.</span>
      </div>

      <div
        v-else-if="runtimeLoadState === 'idle'"
        class="fof-host__message fof-host__message--subtle fof-host__message--idle"
      >
        <p>Tryck Start</p>
        <span>Spelplanen är redo. Motorn laddas när rundan startar.</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.fof-host {
  width: 100%;
}

.fof-host__playfield {
  position: relative;
  overflow: hidden;
  aspect-ratio: var(--fof-cabinet-aspect-ratio, 0.76);
  border-radius: clamp(1.25rem, 2vw, 1.8rem);
  border: 1px solid rgba(255, 245, 225, 0.12);
  background: #100f0c;
  box-shadow:
    inset 0 1px 0 rgba(255, 243, 222, 0.12),
    0 18px 34px rgba(12, 8, 5, 0.3);
  touch-action: none;
}

.fof-host__backdrop {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 20%, rgba(102, 181, 130, 0.18), transparent 24%),
    radial-gradient(circle at 22% 78%, rgba(255, 126, 174, 0.14), transparent 20%),
    radial-gradient(circle at 78% 72%, rgba(108, 170, 255, 0.16), transparent 22%),
    linear-gradient(180deg, rgba(18, 28, 24, 0.94), rgba(8, 11, 10, 0.98));
  pointer-events: none;
}

.fof-host__glass,
.fof-host__scanline {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.fof-host__glass {
  background:
    linear-gradient(130deg, rgba(255, 255, 255, 0.16), transparent 18%),
    linear-gradient(180deg, rgba(7, 9, 8, 0.05), rgba(7, 9, 8, 0.34));
}

.fof-host__scanline {
  background:
    repeating-linear-gradient(180deg, transparent, transparent 17px, rgba(255, 255, 255, 0.018) 18px);
  mix-blend-mode: screen;
  opacity: 0.46;
}

.fof-host__edge {
  position: absolute;
  left: clamp(0.9rem, 1.5vw, 1.2rem);
  right: clamp(0.9rem, 1.5vw, 1.2rem);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  z-index: 2;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(246, 239, 225, 0.88);
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.24);
  pointer-events: none;
}

.fof-host__edge--top {
  top: clamp(0.85rem, 1.4vw, 1rem);
}

.fof-host__message {
  position: absolute;
  left: 50%;
  bottom: 11.5%;
  z-index: 2;
  transform: translateX(-50%);
  display: grid;
  gap: 0.16rem;
  padding: 0.72rem 1rem 0.78rem;
  border-radius: 999px;
  background: rgba(20, 27, 22, 0.78);
  border: 1px solid rgba(255, 243, 221, 0.16);
  backdrop-filter: blur(8px);
  text-align: center;
  pointer-events: none;
}

.fof-host__message--subtle {
  background: rgba(20, 27, 22, 0.58);
}

.fof-host__message--idle {
  bottom: 4.8%;
  padding: 0.5rem 0.8rem 0.56rem;
  background: rgba(20, 27, 22, 0.42);
  border-color: rgba(255, 243, 221, 0.1);
}

.fof-host__load-failed {
  position: absolute;
  left: 50%;
  bottom: 11.5%;
  z-index: 2;
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100% - 1.5rem);
  max-height: calc(100% - 3rem);
  overflow-y: auto;
  border-radius: 1rem;
  background: var(--huleedu-canvas);
  border: 1px solid rgba(20, 27, 22, 0.16);
  pointer-events: auto;
}

.fof-host__message p,
.fof-host__message span {
  margin: 0;
}

.fof-host__message p {
  font-size: 0.76rem;
  font-weight: 900;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #f6efe1;
}

.fof-host__message span {
  font-size: 0.84rem;
  color: rgba(246, 239, 225, 0.8);
}

.fof-host__message--idle p {
  font-size: 0.64rem;
  letter-spacing: 0.16em;
}

.fof-host__message--idle span {
  font-size: 0.74rem;
  color: rgba(246, 239, 225, 0.72);
}
</style>
