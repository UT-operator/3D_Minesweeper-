import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEFAULT_SIZE, CellState } from './GameLogic.js';

const CUBE_GAP = 0.04;
const CUBE_SIZE = 1 - CUBE_GAP;
const CELL_SPACING = 1;

const HIDDEN_COLOR = 0x8ba6bc;
const FLAGGED_COLOR = 0xffa500;
const MINE_COLOR = 0xff4757;
const EDGE_COLOR = 0x2d3748;
const EXPLODE_GAP = CUBE_SIZE * 1.5;

/** 지뢰 단서 색상 (6방향 기준, 최대 6) */
export const MINE_COUNT_COLORS = [
  0xe0e0e0, // 0 — 안전 빈 공간
  0x0000ff, // 1
  0x008000, // 2
  0xff0000, // 3
  0x000080, // 4
  0xff1493, // 5 — 핫핑크 (경고)
  0x8b0000, // 6 — 블러드 레드 (최대)
];

const NUMBER_COLORS = MINE_COUNT_COLORS.map(
  (hex) => `#${hex.toString(16).padStart(6, '0')}`
);

function colorForMineCount(count) {
  const index = Math.min(Math.max(count, 0), 6);
  return MINE_COUNT_COLORS[index];
}

function createNumberAtlas() {
  const cellSize = 64;
  const cols = 9;
  const rows = 3;
  const canvas = document.createElement('canvas');
  canvas.width = cellSize * cols;
  canvas.height = cellSize * rows;
  const ctx = canvas.getContext('2d');

  for (let n = 0; n <= 6; n++) {
    const col = n % cols;
    const row = Math.floor(n / cols);
    const x = col * cellSize;
    const y = row * cellSize;

    ctx.fillStyle = '#e8eef4';
    ctx.fillRect(x, y, cellSize, cellSize);

    if (n > 0) {
      ctx.fillStyle = NUMBER_COLORS[(n - 1) % NUMBER_COLORS.length];
      ctx.font = 'bold 42px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), x + cellSize / 2, y + cellSize / 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

export class Renderer {
  constructor(canvas, size = DEFAULT_SIZE) {
    this.canvas = canvas;
    this.size = size;
    this.totalCells = size * size * size;
    this.sliceX = -1;
    this.sliceY = -1;
    this.sliceZ = -1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xffffff);

    this.camera = new THREE.PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      0.1,
      500
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.7;
    this.controls.zoomSpeed = 1.1;
    this.controls.panSpeed = 0.6;

    this.dummy = new THREE.Object3D();
    this.numberDummy = new THREE.Object3D();
    this.hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    this._tempMatrix = new THREE.Matrix4();
    this.numberAtlas = createNumberAtlas();

    this.setupLights();
    this.createInstancedCubes();
    this.createEdgeOutlines();
    this.createNumberOverlay();
    this.adjustCameraForSize();

    window.addEventListener('resize', this.onResize);
  }

  get gridOffset() {
    return (this.size - 1) / 2;
  }

  setupLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    this.scene.add(ambient);

    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(6, 10, 8);
    dir.castShadow = true;
    this.scene.add(dir);

    const fill = new THREE.DirectionalLight(0xa0c4ff, 0.35);
    fill.position.set(-5, 2, -4);
    this.scene.add(fill);
  }

  adjustCameraForSize() {
    const dist = this.size * 2.2 + 2;
    this.camera.position.set(dist * 0.75, dist * 0.65, dist * 0.9);
    this.camera.far = Math.max(200, dist * 8);
    this.camera.updateProjectionMatrix();
    this.controls.target.set(0, 0, 0);
    this.controls.minDistance = this.size * 0.9;
    this.controls.maxDistance = this.size * 5.5;
    this.controls.update();
  }

  indexToCoord(index) {
    return {
      x: index % this.size,
      y: Math.floor(index / this.size) % this.size,
      z: Math.floor(index / (this.size * this.size)),
    };
  }

  coordToWorld(x, y, z) {
    const offset = this.gridOffset;
    const { ox, oy, oz } = this.getExplodeOffset(x, y, z);
    return new THREE.Vector3(
      (x - offset) * CELL_SPACING + ox,
      (y - offset) * CELL_SPACING + oy,
      (z - offset) * CELL_SPACING + oz
    );
  }

  getExplodeOffset(x, y, z) {
    let ox = 0;
    let oy = 0;
    let oz = 0;

    if (this.sliceX >= 0) {
      ox += x <= this.sliceX ? -EXPLODE_GAP : EXPLODE_GAP;
    }
    if (this.sliceY >= 0) {
      oy += y <= this.sliceY ? -EXPLODE_GAP : EXPLODE_GAP;
    }
    if (this.sliceZ >= 0) {
      oz += z <= this.sliceZ ? -EXPLODE_GAP : EXPLODE_GAP;
    }

    return { ox, oy, oz };
  }

  getCellColor(state, neighborCount) {
    switch (state) {
      case CellState.HIDDEN:
        return HIDDEN_COLOR;
      case CellState.FLAGGED:
        return FLAGGED_COLOR;
      case CellState.MINE:
        return MINE_COLOR;
      case CellState.REVEALED:
        return colorForMineCount(neighborCount);
      default:
        return HIDDEN_COLOR;
    }
  }

  markInstancesDirty() {
    this.cubeMesh.instanceMatrix.needsUpdate = true;
    this.edgeMesh.instanceMatrix.needsUpdate = true;
    if (this.cubeMesh.instanceColor) {
      this.cubeMesh.instanceColor.needsUpdate = true;
    }
  }

  applyInstanceMatrix(index, matrix) {
    this.cubeMesh.setMatrixAt(index, matrix);
    if (this.edgeMesh) {
      this.edgeMesh.setMatrixAt(index, matrix);
    }
  }

  finalizeInstancedMesh(mesh) {
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    mesh.frustumCulled = false;
  }

  createInstancedCubes() {
    const geometry = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);
    const material = new THREE.MeshBasicMaterial({
      color: HIDDEN_COLOR,
    });

    this.cubeMesh = new THREE.InstancedMesh(geometry, material, this.totalCells);
    this.cubeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cubeMesh.castShadow = true;
    this.cubeMesh.receiveShadow = true;

    const hiddenColor = new THREE.Color(HIDDEN_COLOR);

    for (let i = 0; i < this.totalCells; i++) {
      this.setCubeTransform(i);
      this.cubeMesh.setColorAt(i, hiddenColor);
    }

    this.cubeMesh.instanceMatrix.needsUpdate = true;
    if (this.cubeMesh.instanceColor) {
      this.cubeMesh.instanceColor.needsUpdate = true;
    }
    this.finalizeInstancedMesh(this.cubeMesh);
    this.scene.add(this.cubeMesh);
  }

  createEdgeOutlines() {
    const boxGeo = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);
    const edgeMaterial = new THREE.MeshBasicMaterial({
      color: EDGE_COLOR,
      wireframe: true,
    });

    this.edgeMesh = new THREE.InstancedMesh(boxGeo, edgeMaterial, this.totalCells);
    this.edgeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < this.totalCells; i++) {
      this.setCubeTransform(i);
    }

    this.edgeMesh.instanceMatrix.needsUpdate = true;
    this.finalizeInstancedMesh(this.edgeMesh);
    this.scene.add(this.edgeMesh);
  }

  createNumberOverlay() {
    const geometry = new THREE.PlaneGeometry(CUBE_SIZE * 0.72, CUBE_SIZE * 0.72);
    const material = new THREE.MeshBasicMaterial({
      map: this.numberAtlas,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.numberMesh = new THREE.InstancedMesh(geometry, material, this.totalCells);
    this.numberMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.numberMesh.count = this.totalCells;

    this.numberUV = new Float32Array(this.totalCells * 2);
    this.numberMesh.geometry.setAttribute(
      'instanceUV',
      new THREE.InstancedBufferAttribute(this.numberUV, 2)
    );

    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        attribute vec2 instanceUV;
        varying vec2 vAtlasUV;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vec2 atlasCell = instanceUV;
        vAtlasUV = vec2(
          (atlasCell.x + uv.x) / 9.0,
          (atlasCell.y + uv.y) / 3.0
        );`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        varying vec2 vAtlasUV;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 texelColor = texture2D( map, vAtlasUV );
          diffuseColor *= texelColor;
        #endif`
      );
    };

    for (let i = 0; i < this.totalCells; i++) {
      this.numberMesh.setMatrixAt(i, this.hiddenMatrix);
    }
    this.numberMesh.instanceMatrix.needsUpdate = true;
    this.finalizeInstancedMesh(this.numberMesh);
    this.scene.add(this.numberMesh);
  }

  disposeMeshes() {
    const removeMesh = (mesh) => {
      if (!mesh) return;
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      if (mesh.material) {
        mesh.material.dispose();
      }
    };

    removeMesh(this.cubeMesh);
    removeMesh(this.edgeMesh);
    removeMesh(this.numberMesh);

    this.cubeMesh = null;
    this.edgeMesh = null;
    this.numberMesh = null;
    this.numberUV = null;
  }

  rebuild(size) {
    const sizeChanged = size !== this.size;

    if (sizeChanged) {
      this.disposeMeshes();
      this.size = size;
      this.totalCells = size * size * size;
      this.createInstancedCubes();
      this.createEdgeOutlines();
      this.createNumberOverlay();
      this.adjustCameraForSize();
    }

    this.resetVisuals();
  }

  setCubeTransform(index) {
    const { x, y, z } = this.indexToCoord(index);
    const pos = this.coordToWorld(x, y, z);

    this.dummy.position.copy(pos);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.quaternion.identity();
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();

    this.applyInstanceMatrix(index, this.dummy.matrix);
  }

  applyCellVisual(index, state, neighborCount = 0) {
    const { x, y, z } = this.indexToCoord(index);
    const pos = this.coordToWorld(x, y, z);

    this.dummy.position.copy(pos);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.quaternion.identity();
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();

    this.applyInstanceMatrix(index, this.dummy.matrix);
    this.cubeMesh.setColorAt(index, new THREE.Color(this.getCellColor(state, neighborCount)));
    this.hideNumber(index);
  }

  updateSlicing(getCellState, getNeighborCount) {
    for (let i = 0; i < this.totalCells; i++) {
      this.applyCellVisual(i, getCellState(i), getNeighborCount(i));
    }
    this.markInstancesDirty();
    this.finalizeInstancedMesh(this.cubeMesh);
    this.finalizeInstancedMesh(this.edgeMesh);
  }

  setNumberAtlasCell(index, number) {
    const cols = 9;
    const col = number % cols;
    const row = Math.floor(number / cols);
    this.numberUV[index * 2] = col;
    this.numberUV[index * 2 + 1] = row;
    this.numberMesh.geometry.attributes.instanceUV.needsUpdate = true;
  }

  hideNumber(index) {
    this.numberMesh.setMatrixAt(index, this.hiddenMatrix);
  }

  showNumber(index, neighborCount, position) {
    this.numberDummy.position.copy(position);
    this.numberDummy.rotation.copy(this.camera.rotation);
    this.numberDummy.scale.set(1, 1, 1);
    this.numberDummy.updateMatrix();
    this.numberMesh.setMatrixAt(index, this.numberDummy.matrix);
    this.setNumberAtlasCell(index, neighborCount);
  }

  updateInstance(index, state, neighborCount = 0) {
    this.applyCellVisual(index, state, neighborCount);
  }

  resetVisuals() {
    this.sliceX = -1;
    this.sliceY = -1;
    this.sliceZ = -1;

    const hiddenColor = new THREE.Color(HIDDEN_COLOR);

    for (let i = 0; i < this.totalCells; i++) {
      this.setCubeTransform(i);
      this.cubeMesh.setColorAt(i, hiddenColor);
      this.hideNumber(i);
      this.numberUV[i * 2] = 0;
      this.numberUV[i * 2 + 1] = 0;
    }

    this.cubeMesh.instanceMatrix.needsUpdate = true;
    if (this.cubeMesh.instanceColor) {
      this.cubeMesh.instanceColor.needsUpdate = true;
    }
    this.edgeMesh.instanceMatrix.needsUpdate = true;
    this.numberMesh.instanceMatrix.needsUpdate = true;
    this.numberMesh.geometry.attributes.instanceUV.needsUpdate = true;
    this.finalizeInstancedMesh(this.cubeMesh);
    this.finalizeInstancedMesh(this.edgeMesh);
  }

  refreshAll(getCellState, getNeighborCount) {
    this.updateSlicing(getCellState, getNeighborCount);
  }

  updateInstances(indices, getCellState, getNeighborCount) {
    for (const index of indices) {
      this.applyCellVisual(
        index,
        getCellState(index),
        getNeighborCount(index)
      );
    }
    this.markInstancesDirty();
  }

  getSliceValues() {
    return {
      sliceX: this.sliceX,
      sliceY: this.sliceY,
      sliceZ: this.sliceZ,
    };
  }

  setSlice(axis, value) {
    const max = this.size - 1;
    const clamped = Math.max(-1, Math.min(max, value));

    if (axis === 'x') this.sliceX = clamped;
    if (axis === 'y') this.sliceY = clamped;
    if (axis === 'z') this.sliceZ = clamped;
  }

  peelSlice(axis) {
    const max = this.size - 1;
    if (axis === 'x' && this.sliceX < max) this.sliceX++;
    if (axis === 'y' && this.sliceY < max) this.sliceY++;
    if (axis === 'z' && this.sliceZ < max) this.sliceZ++;
  }

  restoreSlice(axis) {
    if (axis === 'x' && this.sliceX > -1) this.sliceX--;
    if (axis === 'y' && this.sliceY > -1) this.sliceY--;
    if (axis === 'z' && this.sliceZ > -1) this.sliceZ--;
  }

  resetSlices() {
    this.sliceX = -1;
    this.sliceY = -1;
    this.sliceZ = -1;
  }

  onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  render() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    this.controls.dispose();
    this.disposeMeshes();
    if (this.numberAtlas) {
      this.numberAtlas.dispose();
    }
    this.renderer.dispose();
  }
}
