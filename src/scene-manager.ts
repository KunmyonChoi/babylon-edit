import { Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, MeshBuilder, StandardMaterial, Color3, Color4 } from "@babylonjs/core";

export class SceneManager {
  engine!: Engine;
  scene!: Scene;
  camera!: ArcRotateCamera;
  canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  async init() {
    this.engine = new Engine(this.canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      xrCompatible: true,
    });

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.02, 0.02, 0.05, 1);

    // Camera
    this.camera = new ArcRotateCamera(
      "mainCamera",
      -Math.PI / 2,
      Math.PI / 3,
      8,
      Vector3.Zero(),
      this.scene
    );
    this.camera.attachControl(this.canvas, true);
    this.camera.minZ = 0.1;
    this.camera.wheelPrecision = 30;
    this.camera.lowerRadiusLimit = 1;
    this.camera.upperRadiusLimit = 50;

    // Lights
    const hemi = new HemisphericLight("hemiLight", new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.8;

    // Ground (physics collider for walls/floor)
    this.createEnvironment();
  }

  private createEnvironment() {
    // Floor
    const ground = MeshBuilder.CreateGround("ground", { width: 20, height: 20 }, this.scene);
    const groundMat = new StandardMaterial("groundMat", this.scene);
    groundMat.diffuseColor = new Color3(0.15, 0.15, 0.2);
    groundMat.specularColor = new Color3(0.05, 0.05, 0.05);
    groundMat.alpha = 0.6;
    ground.material = groundMat;
    ground.receiveShadows = true;

    // Walls (4 sides)
    const wallHeight = 4;
    const wallWidth = 20;
    const wallThickness = 0.2;
    const wallPositions = [
      { name: "wallBack", pos: new Vector3(0, wallHeight / 2, -wallWidth / 2), rot: 0 },
      { name: "wallFront", pos: new Vector3(0, wallHeight / 2, wallWidth / 2), rot: 0 },
      { name: "wallLeft", pos: new Vector3(-wallWidth / 2, wallHeight / 2, 0), rot: Math.PI / 2 },
      { name: "wallRight", pos: new Vector3(wallWidth / 2, wallHeight / 2, 0), rot: Math.PI / 2 },
    ];

    for (const w of wallPositions) {
      const wall = MeshBuilder.CreateBox(w.name, {
        width: wallWidth,
        height: wallHeight,
        depth: wallThickness,
      }, this.scene);
      wall.position = w.pos;
      wall.rotation.y = w.rot;
      const wallMat = new StandardMaterial(w.name + "Mat", this.scene);
      wallMat.diffuseColor = new Color3(0.1, 0.12, 0.18);
      wallMat.alpha = 0.3;
      wall.material = wallMat;
    }

    // Grid helper lines on ground
    const gridLines = MeshBuilder.CreateLines("grid", {
      points: this.generateGridPoints(20, 1),
    }, this.scene);
    gridLines.color = new Color3(0.15, 0.25, 0.3);
  }

  private generateGridPoints(size: number, step: number): Vector3[] {
    const points: Vector3[] = [];
    const half = size / 2;
    for (let i = -half; i <= half; i += step) {
      points.push(new Vector3(i, 0.01, -half));
      points.push(new Vector3(i, 0.01, half));
      points.push(new Vector3(i, 0.01, half)); // degenerate to break line
      points.push(new Vector3(-half, 0.01, i));
      points.push(new Vector3(half, 0.01, i));
      if (i < half) {
        points.push(new Vector3(half, 0.01, i)); // degenerate
      }
    }
    return points;
  }
}
