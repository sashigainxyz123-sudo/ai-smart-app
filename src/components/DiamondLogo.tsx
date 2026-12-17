import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  createDiamondRig,
  createFloorReflectionTexture,
} from "../three/createDiamondMesh";

interface DiamondLogoProps {
  size?: number;
  animate3D?: boolean;
  variant?: "hero" | "icon";
  shine?: boolean;
  sparkles?: boolean;
  className?: string;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl = probeCanvas.getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const DiamondLogo: React.FC<DiamondLogoProps> = ({
  size = 40,
  animate3D = true,
  variant = "icon",
  sparkles = false,
  className = "",
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const animateRef = useRef(animate3D);
  animateRef.current = animate3D;

  const isHero = variant === "hero" || size >= 72;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = size;
    const height = size;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Mandatory studio environment map for PBR crystal & clearcoat reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      isHero ? 34 : 32,
      1,
      0.1,
      40
    );
    camera.position.set(0, isHero ? 0.55 : 0.48, isHero ? 4.4 : 3.9);
    camera.lookAt(0, isHero ? -0.15 : -0.12, 0);

    // Three-point & multi-color studio lighting rig for crystal dispersion
    const hemiLight = new THREE.HemisphereLight(0x67e8f9, 0x312e81, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3.5, 5.2, 4.0);
    scene.add(keyLight);

    const cyanPoint = new THREE.PointLight(0x00f5d4, 14, 18, 2);
    cyanPoint.position.set(-2.8, 1.8, 2.6);
    scene.add(cyanPoint);

    const sapphirePoint = new THREE.PointLight(0x2563eb, 15, 18, 2);
    sapphirePoint.position.set(2.8, 1.0, 2.4);
    scene.add(sapphirePoint);

    const violetRim = new THREE.PointLight(0x6366f1, 16, 18, 2);
    violetRim.position.set(0.0, -2.0, -2.6);
    scene.add(violetRim);

    const { group: diamondGroup, disposables } = createDiamondRig({
      isSoftwareGl,
      includeSparkles: isHero || sparkles,
    });
    diamondGroup.rotation.x = 0.22;
    scene.add(diamondGroup);

    // Hero glowing floor reflection beneath levitating diamond
    let floorMesh: THREE.Mesh | null = null;
    let floorGeo: THREE.PlaneGeometry | null = null;
    let floorMat: THREE.MeshBasicMaterial | null = null;
    let floorTex: THREE.CanvasTexture | null = null;

    if (isHero) {
      floorTex = createFloorReflectionTexture();
      floorGeo = new THREE.PlaneGeometry(2.8, 2.8);
      floorMat = new THREE.MeshBasicMaterial({
        map: floorTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      });
      floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.set(0, -1.35, 0);
      scene.add(floorMesh);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (animateRef.current) {
        diamondGroup.rotation.y += delta * (isHero ? 0.95 : 0.72);
        diamondGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.05;
        if (isHero) {
          diamondGroup.position.y = Math.sin(elapsed * 2.1) * 0.09;
          if (floorMesh && floorMat) {
            const pulse = 1 - Math.sin(elapsed * 2.1) * 0.08;
            floorMesh.scale.set(pulse, pulse, 1);
            floorMat.opacity = 0.65 + Math.sin(elapsed * 2.1) * 0.12;
          }
        }
      }

      renderer.render(scene, camera);

      if (animateRef.current) {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      disposables.textures.forEach((t) => t.dispose());

      floorGeo?.dispose();
      floorMat?.dispose();
      floorTex?.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size, isHero, sparkles]);

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {isHero && (
        <div
          className="pointer-events-none absolute -inset-4 rounded-full blur-2xl opacity-70"
          style={{
            background:
              "radial-gradient(circle, rgba(0,245,212,0.34) 0%, rgba(37,99,235,0.24) 50%, rgba(99,102,241,0) 76%)",
          }}
        />
      )}
      <div ref={mountRef} className="relative w-full h-full" />
    </div>
  );
};
