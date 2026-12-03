import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const CrayonMotionShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBoost: { value: 0.0 },
    uTime: { value: 0.0 },
    uDanger: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBoost;
    uniform float uTime;
    uniform float uDanger;
    varying vec2 vUv;

    float hash(float n) {
      return fract(sin(n) * 43758.5453123);
    }

    void main() {
      vec2 center = vec2(0.5, 0.44);
      vec2 dir = vUv - center;
      float dist = length(dir);

      vec4 baseCol = texture2D(tDiffuse, vUv);

      // Radial motion blur during speed bursts
      if (uBoost > 0.01) {
        vec4 accum = vec4(0.0);
        float blurStrength = uBoost * 0.028 * smoothstep(0.08, 0.65, dist);
        const int SAMPLES = 8;
        for (int i = 0; i < SAMPLES; i++) {
          float fi = float(i) / float(SAMPLES - 1);
          vec2 sampleUv = clamp(vUv - dir * blurStrength * fi, 0.002, 0.998);
          accum += texture2D(tDiffuse, sampleUv);
        }
        baseCol = mix(baseCol, accum / float(SAMPLES), clamp(uBoost * 0.85, 0.0, 0.85));

        // Hand-drawn crayon radial speed streaks near screen perimeter
        float angle = atan(dir.y, dir.x);
        float spokeId = floor((angle + 3.14159265) * 18.0);
        float jitterTime = floor(uTime * 18.0);
        float spokeRnd = hash(spokeId + jitterTime * 13.7);
        float spokeMask = smoothstep(0.66, 0.95, spokeRnd);
        float radialMask = smoothstep(0.32, 0.72, dist);
        float lineNoise = fract((angle + 3.14159265) * 18.0);
        float crispLine = smoothstep(0.18, 0.35, lineNoise) * (1.0 - smoothstep(0.65, 0.82, lineNoise));
        float streak = spokeMask * radialMask * crispLine * uBoost;

        vec3 speedColor = mix(vec3(1.0, 0.95, 0.62), vec3(1.0, 1.0, 1.0), hash(spokeId * 3.1));
        baseCol.rgb = mix(baseCol.rgb, speedColor, clamp(streak * 0.72, 0.0, 0.72));
      }

      // Coral-red crayon danger pulse when tugged by a whirlpool
      if (uDanger > 0.01) {
        float rim = smoothstep(0.36, 0.85, dist) * uDanger;
        baseCol.rgb = mix(baseCol.rgb, vec3(0.95, 0.25, 0.20), rim * 0.38);
      }

      gl_FragColor = baseCol;
    }
  `,
};

export class PostFXPipeline {
  private composer: EffectComposer;
  private motionPass: ShaderPass;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    this.motionPass = new ShaderPass(CrayonMotionShader);
    const outputPass = new OutputPass();

    this.composer.addPass(renderPass);
    this.composer.addPass(this.motionPass);
    this.composer.addPass(outputPass);
  }

  public setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
  }

  public render(boostIntensity: number, dangerIntensity: number, time: number): void {
    this.motionPass.uniforms['uBoost'].value = boostIntensity;
    this.motionPass.uniforms['uDanger'].value = dangerIntensity;
    this.motionPass.uniforms['uTime'].value = time;
    this.composer.render();
  }
}
