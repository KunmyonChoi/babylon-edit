import { SceneLoader, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import type { SceneManager } from "./scene-manager";

/**
 * Gaussian Splatting loader using Babylon.js native .splat/.ply support (v7+).
 * Babylon.js 7.x added GaussianSplatting mesh support natively.
 */
export class GaussianSplatLoader {
  private sceneManager: SceneManager;
  private loadedSplats: any[] = [];

  constructor(sceneManager: SceneManager) {
    this.sceneManager = sceneManager;
  }

  async loadFromUrl(url: string): Promise<void> {
    const scene = this.sceneManager.scene;

    try {
      // Babylon.js 7+ supports .splat and .ply natively via GaussianSplattingMesh
      const { GaussianSplattingMesh } = await import("@babylonjs/core/Meshes/GaussianSplatting/gaussianSplattingMesh");

      const splat = new GaussianSplattingMesh("gaussianSplat", null, scene);
      await splat.loadFileAsync(url);

      splat.position = Vector3.Zero();
      this.loadedSplats.push(splat);

      console.log(`Gaussian splat loaded from URL: ${url}`);
    } catch (err) {
      console.error("Failed to load gaussian splat:", err);
      throw err;
    }
  }

  async loadFromFile(file: File): Promise<void> {
    const url = URL.createObjectURL(file);
    try {
      await this.loadFromUrl(url);
    } finally {
      // Keep URL alive while splat uses it; revoke later if needed
    }
  }

  /**
   * Create a demo gaussian splat-like point cloud for testing
   * when no .splat file is available.
   */
  async createDemoPointCloud() {
    const scene = this.sceneManager.scene;
    const { PointsCloudSystem } = await import("@babylonjs/core");

    const pcs = new PointsCloudSystem("demoCloud", 2, scene);

    pcs.addPoints(50000, (particle: any) => {
      // Create a room-like point cloud
      const r = 5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;

      // Mix of room walls + random interior points
      if (Math.random() < 0.3) {
        // Wall points
        const wall = Math.floor(Math.random() * 6);
        switch (wall) {
          case 0: particle.position.set(r * (Math.random() - 0.5) * 2, Math.random() * 4, -r); break;
          case 1: particle.position.set(r * (Math.random() - 0.5) * 2, Math.random() * 4, r); break;
          case 2: particle.position.set(-r, Math.random() * 4, r * (Math.random() - 0.5) * 2); break;
          case 3: particle.position.set(r, Math.random() * 4, r * (Math.random() - 0.5) * 2); break;
          case 4: particle.position.set(r * (Math.random() - 0.5) * 2, 0, r * (Math.random() - 0.5) * 2); break;
          case 5: particle.position.set(r * (Math.random() - 0.5) * 2, 4, r * (Math.random() - 0.5) * 2); break;
        }
        particle.color.set(0.4 + Math.random() * 0.2, 0.35 + Math.random() * 0.15, 0.3 + Math.random() * 0.1, 1);
      } else {
        // Scattered interior points
        particle.position.set(
          (Math.random() - 0.5) * r * 1.5,
          Math.random() * 3.5,
          (Math.random() - 0.5) * r * 1.5
        );
        particle.color.set(
          0.2 + Math.random() * 0.6,
          0.2 + Math.random() * 0.6,
          0.3 + Math.random() * 0.6,
          0.6 + Math.random() * 0.4
        );
      }
    });

    pcs.buildMeshAsync();
    console.log("Demo point cloud created (50k points)");
  }

  dispose() {
    for (const splat of this.loadedSplats) {
      splat.dispose();
    }
    this.loadedSplats = [];
  }
}
