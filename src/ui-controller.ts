import type { SceneManager } from "./scene-manager";
import type { PhysicsManager } from "./physics-manager";
import type { GaussianSplatLoader } from "./gaussian-splat-loader";
import type { XRManager } from "./xr-manager";
import type { HandTracker } from "./hand-tracker";

interface UIControllerOptions {
  sceneManager: SceneManager;
  physicsManager: PhysicsManager;
  splatLoader: GaussianSplatLoader;
  xrManager: XRManager;
  handTracker: HandTracker;
}

export class UIController {
  private opts: UIControllerOptions;

  constructor(opts: UIControllerOptions) {
    this.opts = opts;
  }

  bind() {
    const { physicsManager, splatLoader, xrManager, handTracker } = this.opts;
    const statusEl = document.getElementById("statusText")!;

    // Hand tracking toggle
    const btnHand = document.getElementById("btnToggleHand") as HTMLButtonElement;
    btnHand.addEventListener("click", async () => {
      if (handTracker.active) {
        handTracker.stop();
        btnHand.textContent = "Start Hand Tracking";
        statusEl.innerHTML = '<span class="status">Hand tracking stopped.</span>';
      } else {
        try {
          statusEl.textContent = "Starting hand tracking...";
          await handTracker.start();
          btnHand.textContent = "Stop Hand Tracking";
          statusEl.innerHTML = '<span class="status">Hand tracking active. Pinch to grab objects!</span>';
        } catch (err: any) {
          statusEl.innerHTML = `<span class="warn">Hand tracking failed: ${err.message}</span>`;
        }
      }
    });

    // Spawn physics box
    const btnSpawn = document.getElementById("btnSpawnBox") as HTMLButtonElement;
    let spawnType = 0;
    btnSpawn.addEventListener("click", () => {
      if (spawnType % 2 === 0) {
        physicsManager.spawnBox();
        statusEl.innerHTML = '<span class="status">Box spawned! Click again for sphere.</span>';
      } else {
        physicsManager.spawnSphere();
        statusEl.innerHTML = '<span class="status">Sphere spawned! Click again for box.</span>';
      }
      spawnType++;
    });

    // WebXR
    const btnXR = document.getElementById("btnEnterXR") as HTMLButtonElement;
    btnXR.addEventListener("click", async () => {
      try {
        const support = await (await import("./xr-manager")).XRManager.isSupported();
        if (!support.ar && !support.vr) {
          statusEl.innerHTML = '<span class="warn">WebXR not supported on this device/browser.</span>';
          return;
        }

        const mode = support.ar ? "immersive-ar" : "immersive-vr";
        statusEl.textContent = `Entering WebXR (${mode})...`;
        await xrManager.enterXR(mode as any);
        statusEl.innerHTML = `<span class="status">WebXR ${mode} active!</span>`;
      } catch (err: any) {
        statusEl.innerHTML = `<span class="warn">${err.message}</span>`;
      }
    });

    // Load .splat file
    const btnLoad = document.getElementById("btnLoadSplat") as HTMLButtonElement;
    const fileInput = document.getElementById("fileInput") as HTMLInputElement;

    btnLoad.addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;

      try {
        statusEl.textContent = `Loading ${file.name}...`;
        await splatLoader.loadFromFile(file);
        statusEl.innerHTML = `<span class="status">${file.name} loaded successfully!</span>`;
      } catch (err: any) {
        statusEl.innerHTML = `<span class="warn">Failed to load: ${err.message}</span>`;
      }
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      switch (e.key.toLowerCase()) {
        case "b":
          physicsManager.spawnBox();
          break;
        case "s":
          physicsManager.spawnSphere();
          break;
        case "h":
          btnHand.click();
          break;
      }
    });
  }
}
