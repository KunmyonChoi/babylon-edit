import { SceneManager } from "./scene-manager";
import { HandTracker } from "./hand-tracker";
import { PhysicsManager } from "./physics-manager";
import { GaussianSplatLoader } from "./gaussian-splat-loader";
import { XRManager } from "./xr-manager";
import { UIController } from "./ui-controller";

async function main() {
  const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
  const statusEl = document.getElementById("statusText") as HTMLDivElement;

  statusEl.textContent = "Creating scene...";

  // 1) Scene + Engine
  const sceneManager = new SceneManager(canvas);
  await sceneManager.init();
  statusEl.textContent = "Scene ready. Initializing physics...";

  // 2) Physics (Havok)
  const physicsManager = new PhysicsManager(sceneManager);
  await physicsManager.init();
  statusEl.textContent = "Physics ready.";

  // 3) Gaussian Splatting loader
  const splatLoader = new GaussianSplatLoader(sceneManager);

  // 4) WebXR
  const xrManager = new XRManager(sceneManager);

  // 5) Hand Tracking
  const handTracker = new HandTracker(sceneManager, physicsManager);

  // 6) UI wiring
  const ui = new UIController({
    sceneManager,
    physicsManager,
    splatLoader,
    xrManager,
    handTracker,
  });
  ui.bind();

  // Render loop
  sceneManager.engine.runRenderLoop(() => {
    sceneManager.scene.render();
  });

  window.addEventListener("resize", () => {
    sceneManager.engine.resize();
  });

  statusEl.innerHTML = '<span class="status">All systems ready.</span>';
}

main().catch((err) => {
  console.error("Init failed:", err);
  const statusEl = document.getElementById("statusText");
  if (statusEl) statusEl.innerHTML = `<span class="warn">Error: ${err.message}</span>`;
});
