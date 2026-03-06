import {
  WebXRDefaultExperience,
  WebXRState,
  WebXRFeatureName,
} from "@babylonjs/core";
import type { SceneManager } from "./scene-manager";

export class XRManager {
  private sceneManager: SceneManager;
  private xrExperience: WebXRDefaultExperience | null = null;

  constructor(sceneManager: SceneManager) {
    this.sceneManager = sceneManager;
  }

  async enterXR(mode: "immersive-ar" | "immersive-vr" = "immersive-ar") {
    const scene = this.sceneManager.scene;

    if (this.xrExperience) {
      // Already initialized, just enter
      try {
        await this.xrExperience.baseExperience.enterXRAsync(
          mode,
          "local-floor"
        );
        return;
      } catch (err) {
        console.warn("Re-enter XR failed, reinitializing...", err);
      }
    }

    try {
      this.xrExperience = await WebXRDefaultExperience.CreateAsync(scene, {
        uiOptions: {
          sessionMode: mode,
          referenceSpaceType: "local-floor",
        },
        optionalFeatures: true,
      });

      const xr = this.xrExperience;

      // Enable hand tracking if available in XR
      try {
        const handTracking = xr.baseExperience.featuresManager.enableFeature(
          WebXRFeatureName.HAND_TRACKING,
          "latest",
          {
            xrInput: xr.input,
            jointMeshes: {
              enablePhysics: true,
            },
          }
        );
        console.log("WebXR hand tracking enabled");
      } catch (e) {
        console.warn("WebXR hand tracking not available:", e);
      }

      // Enable hit test for AR placement
      if (mode === "immersive-ar") {
        try {
          xr.baseExperience.featuresManager.enableFeature(
            WebXRFeatureName.HIT_TEST,
            "latest"
          );
          console.log("WebXR hit test enabled");
        } catch (e) {
          console.warn("WebXR hit test not available:", e);
        }
      }

      xr.baseExperience.onStateChangedObservable.add((state: WebXRState) => {
        switch (state) {
          case WebXRState.IN_XR:
            console.log("Entered XR session");
            break;
          case WebXRState.NOT_IN_XR:
            console.log("Exited XR session");
            break;
        }
      });

      console.log(`WebXR ${mode} session started`);
    } catch (err: any) {
      console.error("WebXR not available:", err);
      throw new Error(
        `WebXR ${mode} is not supported on this device/browser. ` +
        `Try Chrome on Android or a Quest headset. Error: ${err.message}`
      );
    }
  }

  async exitXR() {
    if (this.xrExperience?.baseExperience) {
      await this.xrExperience.baseExperience.exitXRAsync();
    }
  }

  static async isSupported(): Promise<{ ar: boolean; vr: boolean }> {
    const nav = navigator as any;
    if (!nav.xr) return { ar: false, vr: false };

    const [ar, vr] = await Promise.all([
      nav.xr.isSessionSupported("immersive-ar").catch(() => false),
      nav.xr.isSessionSupported("immersive-vr").catch(() => false),
    ]);

    return { ar, vr };
  }
}
