import * as THREE from 'three';

export const PLAYABLE_MIN_X = -8.6;
export const PLAYABLE_MAX_X = 7.8;

export interface WaveSample {
  y: number;
  slopeX: number; // dy/dx
  normal: THREE.Vector3;
}

/**
 * Deterministic endless curling ocean wave height & slope.
 * Left side (x < -3): sunlit turquoise trough near y ~ 0.15
 * Center-right (-3 .. +8.5): sweeping concave blue wave face rising to y ~ 5.6
 * Far right (+8.5 .. +12): curling crest lip
 */
export function sampleWave(x: number, z: number, time: number, worldDist: number): WaveSample {
  const dz = z - worldDist;

  // Base concave face profile across X
  const u = THREE.MathUtils.clamp((x + 9.5) / 19.5, 0.0, 1.35);
  const baseCurve = Math.pow(Math.max(0, u), 1.85) * 5.2;

  // Rolling crayon swells along the wave face
  const ripple1 = Math.sin(dz * 0.18 + x * 0.35 + time * 1.9) * 0.22;
  const ripple2 = Math.cos(dz * 0.33 - x * 0.22 - time * 1.3) * 0.11;
  const y = baseCurve + ripple1 + ripple2;

  // Analytical-ish finite difference for smooth slope & normal
  const eps = 0.18;
  const uR = THREE.MathUtils.clamp((x + eps + 9.5) / 19.5, 0.0, 1.35);
  const yR =
    Math.pow(Math.max(0, uR), 1.85) * 5.2 +
    Math.sin(dz * 0.18 + (x + eps) * 0.35 + time * 1.9) * 0.22 +
    Math.cos(dz * 0.33 - (x + eps) * 0.22 - time * 1.3) * 0.11;

  const yF =
    baseCurve +
    Math.sin((dz - eps) * 0.18 + x * 0.35 + time * 1.9) * 0.22 +
    Math.cos((dz - eps) * 0.33 - x * 0.22 - time * 1.3) * 0.11;

  const slopeX = (yR - y) / eps;
  const slopeZ = (y - yF) / eps;
  const normal = new THREE.Vector3(-slopeX, 1.0, -slopeZ).normalize();

  return { y, slopeX, normal };
}

export class EndlessWaveMesh {
  public readonly group = new THREE.Group();
  private waveGeo: THREE.PlaneGeometry;
  private waveMat: THREE.MeshStandardMaterial;
  private waveMesh: THREE.Mesh;

  private crestGeo: THREE.PlaneGeometry;
  private crestMat: THREE.MeshStandardMaterial;
  private crestMesh: THREE.Mesh;

  private foamGeo: THREE.PlaneGeometry;
  private foamMat: THREE.MeshStandardMaterial;
  private foamMesh: THREE.Mesh;

  private waveTex: THREE.Texture;
  private foamTex: THREE.Texture;

  private readonly segX = 44;
  private readonly segZ = 76;
  private readonly widthX = 28;
  private readonly lengthZ = 175;
  private readonly centerZ = -68;

  constructor(waveTex: THREE.Texture, foamTex: THREE.Texture) {
    this.waveTex = waveTex;
    this.foamTex = foamTex;

    this.waveTex.wrapS = THREE.RepeatWrapping;
    this.waveTex.wrapT = THREE.RepeatWrapping;
    this.waveTex.repeat.set(3.5, 16);

    this.foamTex.wrapS = THREE.RepeatWrapping;
    this.foamTex.wrapT = THREE.RepeatWrapping;
    this.foamTex.repeat.set(1.5, 18);

    // 1. Main sweeping wave face
    this.waveGeo = new THREE.PlaneGeometry(this.widthX, this.lengthZ, this.segX, this.segZ);
    this.waveGeo.rotateX(-Math.PI / 2);
    this.waveGeo.translate(0, 0, this.centerZ);

    this.waveMat = new THREE.MeshStandardMaterial({
      map: this.waveTex,
      roughness: 0.65,
      metalness: 0.02,
    });
    this.waveMesh = new THREE.Mesh(this.waveGeo, this.waveMat);
    this.waveMesh.receiveShadow = true;
    this.group.add(this.waveMesh);

    // 2. Curling overhead wave lip on the right (+X)
    this.crestGeo = new THREE.PlaneGeometry(6.5, this.lengthZ, 12, this.segZ);
    this.crestGeo.rotateX(-Math.PI / 2);
    this.crestGeo.translate(10.5, 0, this.centerZ);

    this.crestMat = new THREE.MeshStandardMaterial({
      map: this.foamTex,
      color: 0xeaf6ff,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    this.crestMesh = new THREE.Mesh(this.crestGeo, this.crestMat);
    this.crestMesh.castShadow = true;
    this.crestMesh.receiveShadow = true;
    this.group.add(this.crestMesh);

    // 3. Frothy whitewater trough ribbon on the left (-X)
    this.foamGeo = new THREE.PlaneGeometry(6.0, this.lengthZ, 8, this.segZ);
    this.foamGeo.rotateX(-Math.PI / 2);
    this.foamGeo.translate(-11.5, 0, this.centerZ);

    this.foamMat = new THREE.MeshStandardMaterial({
      map: this.foamTex,
      color: 0xffffff,
      roughness: 0.85,
    });
    this.foamMesh = new THREE.Mesh(this.foamGeo, this.foamMat);
    this.foamMesh.receiveShadow = true;
    this.group.add(this.foamMesh);
  }

  public update(time: number, worldDist: number): void {
    // Scroll crayon wave textures cleanly with distance
    const uvOffsetY = (worldDist / this.lengthZ) * 16.0;
    this.waveTex.offset.y = -uvOffsetY;
    this.foamTex.offset.y = -(worldDist / this.lengthZ) * 18.0;

    // Deform main wave vertices to match sampleWave()
    const pos = this.waveGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const s = sampleWave(x, z, time, worldDist);
      pos.setY(i, s.y);
    }
    pos.needsUpdate = true;
    this.waveGeo.computeVertexNormals();

    // Deform curling crest lip emerging seamlessly from x = 9.5 .. 13.0
    const cpos = this.crestGeo.attributes.position as THREE.BufferAttribute;
    const cols = 13;
    const rows = this.segZ + 1;
    for (let rz = 0; rz < rows; rz++) {
      const z = this.centerZ - this.lengthZ * 0.5 + (rz / this.segZ) * this.lengthZ;
      const dz = z - worldDist;
      const baseSample = sampleWave(9.5, z, time, worldDist);
      const baseEdge = baseSample.y;
      const curlWave = Math.sin(dz * 0.22 + time * 2.4) * 0.26;
      for (let cx = 0; cx < cols; cx++) {
        const idx = rz * cols + cx;
        const t = cx / (cols - 1); // 0 = joined at wave edge -> 1 = curling barrel tip
        const ang = t * Math.PI * 1.15;
        // Start exactly at (9.5, baseEdge) when t=0 so there is zero seam!
        const px = 9.5 + Math.sin(ang * 0.65) * 1.6 - t * 3.1;
        const py = baseEdge - 0.05 + Math.sin(ang * 0.85) * 2.45 + curlWave * t;
        cpos.setXYZ(idx, px, py, z);
      }
    }
    cpos.needsUpdate = true;
    this.crestGeo.computeVertexNormals();

    // Organic undulating whitewater shoreline foam on left edge
    const fpos = this.foamGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fpos.count; i++) {
      const origX = fpos.getX(i);
      const z = fpos.getZ(i);
      const dz = z - worldDist;
      const waveEdge = Math.sin(dz * 0.24 + time * 2.0) * 0.85;
      const x = origX + waveEdge * 0.35;
      const y = 0.06 + Math.sin(dz * 0.28 + x * 0.6 + time * 2.6) * 0.12;
      fpos.setY(i, y);
    }
    fpos.needsUpdate = true;
    this.foamGeo.computeVertexNormals();
  }
}
