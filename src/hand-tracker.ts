import { Vector3, MeshBuilder, StandardMaterial, Color3, Mesh } from "@babylonjs/core";
import type { SceneManager } from "./scene-manager";
import type { PhysicsManager } from "./physics-manager";

interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

// MediaPipe hand landmark indices
const WRIST = 0;
const INDEX_TIP = 8;
const THUMB_TIP = 4;
const MIDDLE_TIP = 12;

export class HandTracker {
  private sceneManager: SceneManager;
  private physicsManager: PhysicsManager;
  private handSpheres: Mesh[] = [];
  private indexSphere!: Mesh;
  private thumbSphere!: Mesh;
  private isTracking = false;
  private hands: any = null;
  private camera: any = null;
  private isPinching = false;
  private lastIndexPos = Vector3.Zero();

  constructor(sceneManager: SceneManager, physicsManager: PhysicsManager) {
    this.sceneManager = sceneManager;
    this.physicsManager = physicsManager;
    this.createHandVisuals();
  }

  private createHandVisuals() {
    const scene = this.sceneManager.scene;

    // Index finger tip sphere (primary interaction point)
    this.indexSphere = MeshBuilder.CreateSphere("indexTip", { diameter: 0.15 }, scene);
    const indexMat = new StandardMaterial("indexMat", scene);
    indexMat.diffuseColor = new Color3(0, 1, 1);
    indexMat.emissiveColor = new Color3(0, 0.4, 0.4);
    indexMat.alpha = 0.7;
    this.indexSphere.material = indexMat;
    this.indexSphere.isVisible = false;

    // Thumb tip sphere
    this.thumbSphere = MeshBuilder.CreateSphere("thumbTip", { diameter: 0.12 }, scene);
    const thumbMat = new StandardMaterial("thumbMat", scene);
    thumbMat.diffuseColor = new Color3(1, 0.5, 0);
    thumbMat.emissiveColor = new Color3(0.4, 0.2, 0);
    thumbMat.alpha = 0.7;
    this.thumbSphere.material = thumbMat;
    this.thumbSphere.isVisible = false;

    // 21 joint spheres for full hand visualization
    for (let i = 0; i < 21; i++) {
      const sphere = MeshBuilder.CreateSphere(`handJoint_${i}`, { diameter: 0.06 }, scene);
      const mat = new StandardMaterial(`handJointMat_${i}`, scene);
      mat.diffuseColor = new Color3(0, 0.8, 0.8);
      mat.emissiveColor = new Color3(0, 0.15, 0.15);
      mat.alpha = 0.5;
      sphere.material = mat;
      sphere.isVisible = false;
      this.handSpheres.push(sphere);
    }
  }

  async start() {
    if (this.isTracking) return;

    const videoEl = document.getElementById("handVideo") as HTMLVideoElement;
    const canvasEl = document.getElementById("handCanvas") as HTMLCanvasElement;

    // Dynamically import MediaPipe
    const { Hands } = await import("@mediapipe/hands");
    const { Camera } = await import("@mediapipe/camera_utils");
    const { drawConnectors, drawLandmarks } = await import("@mediapipe/drawing_utils");

    const hands = new Hands({
      locateFile: (file: string) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5,
    });

    const ctx = canvasEl.getContext("2d")!;

    hands.onResults((results: any) => {
      // Draw overlay on hand canvas
      ctx.save();
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks: HandLandmark[] = results.multiHandLandmarks[0];

        // Draw hand skeleton on overlay
        drawConnectors(ctx, landmarks, Hands.HAND_CONNECTIONS as any, {
          color: "#00FFFF",
          lineWidth: 2,
        });
        drawLandmarks(ctx, landmarks, {
          color: "#FF00FF",
          lineWidth: 1,
          radius: 3,
        });

        // Map hand landmarks to 3D scene
        this.updateHandIn3D(landmarks);
      } else {
        this.hideHandVisuals();
      }

      ctx.restore();
    });

    this.hands = hands;

    // Start camera
    const cam = new Camera(videoEl, {
      onFrame: async () => {
        await hands.send({ image: videoEl });
      },
      width: 640,
      height: 480,
    });
    cam.start();
    this.camera = cam;

    this.isTracking = true;
    console.log("Hand tracking started");
  }

  private updateHandIn3D(landmarks: HandLandmark[]) {
    const scene = this.sceneManager.scene;

    // Map 2D normalized coordinates to 3D world space
    // Using camera frustum mapping
    for (let i = 0; i < 21 && i < landmarks.length; i++) {
      const lm = landmarks[i];
      const worldPos = this.landmarkTo3D(lm);

      this.handSpheres[i].position = worldPos;
      this.handSpheres[i].isVisible = true;
    }

    // Index finger tip
    const indexLm = landmarks[INDEX_TIP];
    const indexPos = this.landmarkTo3D(indexLm);
    this.indexSphere.position = indexPos;
    this.indexSphere.isVisible = true;

    // Thumb tip
    const thumbLm = landmarks[THUMB_TIP];
    const thumbPos = this.landmarkTo3D(thumbLm);
    this.thumbSphere.position = thumbPos;
    this.thumbSphere.isVisible = true;

    // Pinch detection (distance between index and thumb tips)
    const pinchDist = Vector3.Distance(indexPos, thumbPos);
    const wasPinching = this.isPinching;
    this.isPinching = pinchDist < 0.2;

    if (this.isPinching) {
      // Apply force to nearest physics body
      const midpoint = Vector3.Lerp(indexPos, thumbPos, 0.5);
      const velocity = indexPos.subtract(this.lastIndexPos).scale(60); // ~60fps

      if (wasPinching) {
        // Continuous drag — apply impulse toward hand
        this.physicsManager.applyImpulseToNearest(midpoint, velocity.scale(0.3));
      }

      // Visual feedback: change index sphere color when pinching
      const mat = this.indexSphere.material as StandardMaterial;
      mat.emissiveColor = new Color3(0.5, 0, 0.5);
    } else {
      const mat = this.indexSphere.material as StandardMaterial;
      mat.emissiveColor = new Color3(0, 0.4, 0.4);
    }

    // Poke detection: index finger moving forward fast
    const indexVelocity = indexPos.subtract(this.lastIndexPos);
    if (indexVelocity.length() > 0.05 && !this.isPinching) {
      // Push nearby objects
      this.physicsManager.applyImpulseToNearest(
        indexPos,
        indexVelocity.normalize().scale(2)
      );
    }

    this.lastIndexPos = indexPos.clone();
  }

  private landmarkTo3D(lm: HandLandmark): Vector3 {
    // Map normalized [0,1] landmark coordinates to 3D scene space
    // x: 0=right, 1=left (mirrored) -> scene X
    // y: 0=top, 1=bottom -> scene Y
    // z: depth relative to camera
    const sceneWidth = 6;
    const sceneHeight = 4;
    const sceneDepth = 3;

    const x = (0.5 - lm.x) * sceneWidth; // Center and flip
    const y = (0.5 - lm.y) * sceneHeight + 2; // Offset up
    const z = -lm.z * sceneDepth; // Depth mapping

    return new Vector3(x, y, z);
  }

  private hideHandVisuals() {
    this.indexSphere.isVisible = false;
    this.thumbSphere.isVisible = false;
    for (const sphere of this.handSpheres) {
      sphere.isVisible = false;
    }
  }

  stop() {
    if (this.camera) {
      this.camera.stop();
      this.camera = null;
    }
    this.isTracking = false;
    this.hideHandVisuals();
    console.log("Hand tracking stopped");
  }

  get active() {
    return this.isTracking;
  }
}
