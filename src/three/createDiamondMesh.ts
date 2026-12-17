import * as THREE from "three";

const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _n = new THREE.Vector3();
const _centroid = new THREE.Vector3();

/**
 * Builds a watertight 8-fold / 16-girdle Round Brilliant-Cut Diamond BufferGeometry
 * with flat crown table, star facets, bezel kites, upper/lower girdle facets,
 * sculpted girdle band, and pointed conical pavilion.
 */
export function createBrilliantDiamondGeometry(
  scale = 1
): THREE.BufferGeometry {
  const sectors = 8;
  const girdleCount = sectors * 2; // 16

  const yTable = 0.56 * scale;
  const rTable = 0.56 * scale;

  const yMidCrown = 0.34 * scale;
  const rMidCrown = 0.79 * scale;

  const yUpperGirdle = 0.14 * scale;
  const yLowerGirdle = 0.08 * scale;
  const rGirdle = 1.0 * scale;

  const yKeel = -0.48 * scale;
  const rKeel = 0.48 * scale;

  const yCulet = -1.06 * scale;

  const topCenter = new THREE.Vector3(0, yTable, 0);
  const culet = new THREE.Vector3(0, yCulet, 0);

  const tableRing: THREE.Vector3[] = [];
  const midCrownRing: THREE.Vector3[] = [];
  const keelRing: THREE.Vector3[] = [];
  const upperGirdleRing: THREE.Vector3[] = [];
  const lowerGirdleRing: THREE.Vector3[] = [];

  for (let i = 0; i < sectors; i++) {
    const angleMain = (i / sectors) * Math.PI * 2;
    const angleHalf = ((i + 0.5) / sectors) * Math.PI * 2;

    tableRing.push(
      new THREE.Vector3(
        Math.cos(angleMain) * rTable,
        yTable,
        Math.sin(angleMain) * rTable
      )
    );
    midCrownRing.push(
      new THREE.Vector3(
        Math.cos(angleHalf) * rMidCrown,
        yMidCrown,
        Math.sin(angleHalf) * rMidCrown
      )
    );
    keelRing.push(
      new THREE.Vector3(
        Math.cos(angleMain) * rKeel,
        yKeel,
        Math.sin(angleMain) * rKeel
      )
    );
  }

  for (let j = 0; j < girdleCount; j++) {
    const angle = (j / girdleCount) * Math.PI * 2;
    const x = Math.cos(angle) * rGirdle;
    const z = Math.sin(angle) * rGirdle;
    upperGirdleRing.push(new THREE.Vector3(x, yUpperGirdle, z));
    lowerGirdleRing.push(new THREE.Vector3(x, yLowerGirdle, z));
  }

  const positions: number[] = [];

  // Push triangle ensuring outward normal away from origin (0,0,0)
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    _v0.copy(a);
    _v1.copy(b);
    _v2.copy(c);
    _e1.subVectors(_v1, _v0);
    _e2.subVectors(_v2, _v0);
    _n.crossVectors(_e1, _e2);
    _centroid.copy(_v0).add(_v1).add(_v2).multiplyScalar(1 / 3);

    if (_n.dot(_centroid) < 0) {
      positions.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
    } else {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
  };

  for (let i = 0; i < sectors; i++) {
    const nextI = (i + 1) % sectors;
    const prevI = (i - 1 + sectors) % sectors;
    const g0 = (i * 2) % girdleCount;
    const g1 = (i * 2 + 1) % girdleCount;
    const g2 = (i * 2 + 2) % girdleCount;

    // 1. Flat Octagonal Crown Table
    pushTri(topCenter, tableRing[i], tableRing[nextI]);

    // 2. Crown Star Facet
    pushTri(tableRing[i], midCrownRing[i], tableRing[nextI]);

    // 3. Crown Bezel Kite Halves (meet at each table vertex & girdle vertex)
    pushTri(tableRing[i], midCrownRing[prevI], upperGirdleRing[g0]);
    pushTri(tableRing[i], upperGirdleRing[g0], midCrownRing[i]);

    // 4. Upper Girdle Facets
    pushTri(midCrownRing[i], upperGirdleRing[g0], upperGirdleRing[g1]);
    pushTri(midCrownRing[i], upperGirdleRing[g1], upperGirdleRing[g2]);

    // 5. Lower Girdle Facets
    pushTri(lowerGirdleRing[g0], lowerGirdleRing[g1], keelRing[i]);
    pushTri(lowerGirdleRing[g2], keelRing[nextI], lowerGirdleRing[g1]);

    // 6. Pavilion Main Kite Facets tapering to Culet
    pushTri(lowerGirdleRing[g1], keelRing[i], culet);
    pushTri(lowerGirdleRing[g1], culet, keelRing[nextI]);
  }

  // 7. Faceted Girdle Rim Band
  for (let j = 0; j < girdleCount; j++) {
    const nextJ = (j + 1) % girdleCount;
    pushTri(upperGirdleRing[j], lowerGirdleRing[j], lowerGirdleRing[nextJ]);
    pushTri(upperGirdleRing[j], lowerGirdleRing[nextJ], upperGirdleRing[nextJ]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

export interface DiamondRigResources {
  group: THREE.Group;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export function createDiamondRig(options: {
  isSoftwareGl: boolean;
  includeSparkles?: boolean;
}): DiamondRigResources {
  const { isSoftwareGl, includeSparkles = false } = options;
  const group = new THREE.Group();

  const outerGeo = createBrilliantDiamondGeometry(1.0);
  const innerGeo = createBrilliantDiamondGeometry(0.66);
  const edgesGeo = new THREE.EdgesGeometry(outerGeo, 8);

  // Part 1: Outer Optical Crystal Shell (MeshPhysicalMaterial)
  const crystalMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xd8f8ff),
    metalness: 0.06,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 2.417,
    reflectivity: 1.0,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff),
    envMapIntensity: 2.4,
    iridescence: 0.72,
    iridescenceIOR: 1.58,
    attenuationColor: new THREE.Color(0x00f5d4),
    attenuationDistance: 1.35,
    thickness: 1.8,
    transmission: isSoftwareGl ? 0 : 0.74,
    transparent: true,
    opacity: isSoftwareGl ? 0.86 : 0.96,
    flatShading: true,
  });

  const outerMesh = new THREE.Mesh(outerGeo, crystalMaterial);
  outerMesh.renderOrder = 2;

  // Part 2: Inner Dispersion Core (Rich Sapphire / Cyan Facet Glow)
  const coreMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x2563eb),
    emissive: new THREE.Color(0x00f5d4),
    emissiveIntensity: 0.34,
    metalness: 0.45,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.8,
    flatShading: true,
  });

  const innerMesh = new THREE.Mesh(innerGeo, coreMaterial);
  innerMesh.renderOrder = 1;

  // Part 3: Crisp Facet Edge Highlights
  const edgeMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(0xbaf6ff),
    transparent: true,
    opacity: 0.38,
  });
  const edgeLines = new THREE.LineSegments(edgesGeo, edgeMaterial);
  edgeLines.renderOrder = 3;

  group.add(innerMesh, outerMesh, edgeLines);

  const geometries: THREE.BufferGeometry[] = [outerGeo, innerGeo, edgesGeo];
  const materials: THREE.Material[] = [
    crystalMaterial,
    coreMaterial,
    edgeMaterial,
  ];
  const textures: THREE.Texture[] = [];

  // Part 4 (Hero Only): Floating Crystal Sparkle Dust
  if (includeSparkles) {
    const count = 24;
    const sparklePos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
      const radius = 1.35 + (i % 4) * 0.22;
      sparklePos[i * 3] = Math.cos(theta) * radius;
      sparklePos[i * 3 + 1] = ((i % 7) - 3) * 0.32;
      sparklePos[i * 3 + 2] = Math.sin(theta) * radius;
    }
    const sparkleGeo = new THREE.BufferGeometry();
    sparkleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(sparklePos, 3)
    );

    const sparkleCanvas = document.createElement("canvas");
    sparkleCanvas.width = 64;
    sparkleCanvas.height = 64;
    const sctx = sparkleCanvas.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.25, "rgba(103,232,249,0.9)");
      grad.addColorStop(0.6, "rgba(37,99,235,0.35)");
      grad.addColorStop(1, "rgba(99,102,241,0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 64, 64);
    }
    const sparkleTex = new THREE.CanvasTexture(sparkleCanvas);
    sparkleTex.colorSpace = THREE.SRGBColorSpace;

    const sparkleMat = new THREE.PointsMaterial({
      size: 0.14,
      map: sparkleTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
    group.add(sparklePoints);

    geometries.push(sparkleGeo);
    materials.push(sparkleMat);
    textures.push(sparkleTex);
  }

  return {
    group,
    disposables: { geometries, materials, textures },
  };
}

export function createFloorReflectionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    grad.addColorStop(0, "rgba(0, 245, 212, 0.42)");
    grad.addColorStop(0.38, "rgba(37, 99, 235, 0.24)");
    grad.addColorStop(0.72, "rgba(99, 102, 241, 0.08)");
    grad.addColorStop(1, "rgba(11, 15, 25, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
