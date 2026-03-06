import {
  Vector3,
  MeshBuilder,
  StandardMaterial,
  Color3,
  PhysicsAggregate,
  PhysicsShapeType,
  HavokPlugin,
  Mesh,
  AbstractMesh,
} from "@babylonjs/core";
import HavokPhysics from "@babylonjs/havok";
import type { SceneManager } from "./scene-manager";

export class PhysicsManager {
  private sceneManager: SceneManager;
  private havokPlugin!: HavokPlugin;
  private dynamicBodies: { mesh: Mesh; aggregate: PhysicsAggregate }[] = [];

  constructor(sceneManager: SceneManager) {
    this.sceneManager = sceneManager;
  }

  async init() {
    const havokInstance = await HavokPhysics();
    this.havokPlugin = new HavokPlugin(true, havokInstance);
    this.sceneManager.scene.enablePhysics(new Vector3(0, -9.81, 0), this.havokPlugin);

    // Add physics to ground
    const ground = this.sceneManager.scene.getMeshByName("ground");
    if (ground) {
      new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0, restitution: 0.5 }, this.sceneManager.scene);
    }

    // Add physics to walls
    for (const name of ["wallBack", "wallFront", "wallLeft", "wallRight"]) {
      const wall = this.sceneManager.scene.getMeshByName(name);
      if (wall) {
        new PhysicsAggregate(wall, PhysicsShapeType.BOX, { mass: 0, restitution: 0.6 }, this.sceneManager.scene);
      }
    }
  }

  spawnBox(position?: Vector3): Mesh {
    const scene = this.sceneManager.scene;
    const size = 0.3 + Math.random() * 0.5;
    const id = Date.now().toString(36);

    const box = MeshBuilder.CreateBox(`physBox_${id}`, { size }, scene);
    box.position = position ?? new Vector3(
      (Math.random() - 0.5) * 4,
      5 + Math.random() * 3,
      (Math.random() - 0.5) * 4
    );

    const mat = new StandardMaterial(`physBoxMat_${id}`, scene);
    mat.diffuseColor = new Color3(
      0.3 + Math.random() * 0.7,
      0.3 + Math.random() * 0.7,
      0.3 + Math.random() * 0.7
    );
    mat.specularColor = new Color3(0.4, 0.4, 0.4);
    box.material = mat;

    const aggregate = new PhysicsAggregate(box, PhysicsShapeType.BOX, {
      mass: 1,
      restitution: 0.4,
      friction: 0.6,
    }, scene);

    this.dynamicBodies.push({ mesh: box, aggregate });
    return box;
  }

  spawnSphere(position?: Vector3): Mesh {
    const scene = this.sceneManager.scene;
    const radius = 0.15 + Math.random() * 0.25;
    const id = Date.now().toString(36);

    const sphere = MeshBuilder.CreateSphere(`physSphere_${id}`, { diameter: radius * 2 }, scene);
    sphere.position = position ?? new Vector3(
      (Math.random() - 0.5) * 4,
      5 + Math.random() * 3,
      (Math.random() - 0.5) * 4
    );

    const mat = new StandardMaterial(`physSphereMat_${id}`, scene);
    mat.diffuseColor = new Color3(
      0.3 + Math.random() * 0.7,
      0.1 + Math.random() * 0.5,
      0.5 + Math.random() * 0.5
    );
    sphere.material = mat;

    const aggregate = new PhysicsAggregate(sphere, PhysicsShapeType.SPHERE, {
      mass: 0.5,
      restitution: 0.7,
      friction: 0.4,
    }, scene);

    this.dynamicBodies.push({ mesh: sphere, aggregate });
    return sphere;
  }

  applyImpulseToNearest(worldPos: Vector3, force: Vector3) {
    let closest: { mesh: Mesh; aggregate: PhysicsAggregate } | null = null;
    let minDist = Infinity;

    for (const body of this.dynamicBodies) {
      if (body.mesh.isDisposed()) continue;
      const dist = Vector3.Distance(body.mesh.position, worldPos);
      if (dist < minDist && dist < 2.0) {
        minDist = dist;
        closest = body;
      }
    }

    if (closest) {
      closest.aggregate.body.applyImpulse(force, closest.mesh.position);
    }
  }

  getNearestBody(worldPos: Vector3, maxDist = 1.5): AbstractMesh | null {
    let closest: AbstractMesh | null = null;
    let minDist = Infinity;

    for (const body of this.dynamicBodies) {
      if (body.mesh.isDisposed()) continue;
      const dist = Vector3.Distance(body.mesh.position, worldPos);
      if (dist < minDist && dist < maxDist) {
        minDist = dist;
        closest = body.mesh;
      }
    }
    return closest;
  }
}
