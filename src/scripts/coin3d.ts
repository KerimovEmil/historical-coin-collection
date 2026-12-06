import * as THREE from 'three';

export interface Coin3DConfig {
  itemType?: 'coin' | 'banknote' | 'bond';
  obverse: string;
  reverse: string;
  obverseBump?: string;
  reverseBump?: string;
  diameterMm: number;
  thicknessMm: number;
  metalCategory: string;
  edge: string;
  alignment: 'medal' | 'coin';
}

const METAL_PRESETS: Record<string, { color: number; metalness: number; roughness: number }> = {
  Gold: { color: 0xe2be67, metalness: 0.78, roughness: 0.28 },
  Silver: { color: 0xd9dce2, metalness: 0.72, roughness: 0.3 },
  Copper: { color: 0xb8734b, metalness: 0.68, roughness: 0.36 },
  Bronze: { color: 0xa67c52, metalness: 0.66, roughness: 0.38 },
  Nickel: { color: 0xc9cdd3, metalness: 0.72, roughness: 0.3 },
  Brass: { color: 0xd1b25a, metalness: 0.74, roughness: 0.3 },
  Aluminium: { color: 0xe2e5e9, metalness: 0.68, roughness: 0.34 },
  'Bi-metallic': { color: 0xd2c48c, metalness: 0.74, roughness: 0.3 },
  Other: { color: 0xb8b5ad, metalness: 0.65, roughness: 0.35 },
};

function createReededBumpTexture(edge: string): THREE.CanvasTexture | null {
  if (edge === 'plain') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (edge === 'reeded' || edge === 'security') {
    const reeds = 128;
    const step = canvas.width / reeds;
    for (let i = 0; i < reeds; i++) {
      const x = i * step;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, 0, step * 0.45, canvas.height);
      ctx.fillStyle = '#222222';
      ctx.fillRect(x + step * 0.45, 0, step * 0.55, canvas.height);
    }
  } else if (edge === 'lettered') {
    ctx.fillStyle = '#404040';
    ctx.font = 'bold 20px serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('★  DECUS  ET  TUTAMEN  ★  ARCHIVE  ★', 16, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(edge === 'lettered' ? 2 : 3, 1);
  return tex;
}

export class CoinStage {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pivot: THREE.Group;
  private coinMesh: THREE.Mesh | null = null;
  private textureLoader = new THREE.TextureLoader();

  private autoSpin = true;
  private isDragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private targetRotY = 0.25;
  private targetRotX = 0.08;
  private currentRotY = 0.25;
  private currentRotX = 0.08;
  private hoverTiltX = 0;
  private hoverTiltY = 0;
  private rafId = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, initialConfig: Coin3DConfig) {
    this.container = container;
    this.scene = new THREE.Scene();

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 480;

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 5.2);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Three-point sculptural studio lighting
    const ambient = new THREE.AmbientLight(0xfff8ee, 0.95);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xfffcf5, 0x3b3730, 0.75);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(3.5, 4.5, 5.0);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce8ff, 1.1);
    fillLight.position.set(-4.5, -1.5, 3.5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe0a3, 1.4);
    rimLight.position.set(0, 3.5, -5.0);
    this.scene.add(rimLight);

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    this.loadCoin(initialConfig);
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  public loadCoin(config: Coin3DConfig) {
    if (this.coinMesh) {
      this.pivot.remove(this.coinMesh);
      this.coinMesh.geometry.dispose();
      const mats = Array.isArray(this.coinMesh.material)
        ? this.coinMesh.material
        : [this.coinMesh.material];
      mats.forEach((m) => m.dispose());
    }

    if (config.itemType === 'banknote' || config.itemType === 'bond') {
      const widthMm = config.diameterMm > 20 ? config.diameterMm : 150;
      const heightMm = config.thicknessMm > 20 ? config.thicknessMm : 75;
      const aspect = Math.min(Math.max(heightMm / widthMm, 0.35), 1.45);
      const maxW = aspect > 0.9 ? 2.4 : 3.25;
      const w = maxW;
      const h = maxW * aspect;
      const d = 0.025;

      const geometry = new THREE.BoxGeometry(w, h, d);
      const loadFlat = (url: string) => {
        const tex = this.textureLoader.load(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        return tex;
      };

      const edgeMat = new THREE.MeshStandardMaterial({
        color: 0xd8cfbe,
        metalness: 0.02,
        roughness: 0.88,
      });
      const frontTex = loadFlat(config.obverse);
      const backTex = loadFlat(config.reverse);
      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        metalness: 0.04,
        roughness: 0.78,
      });
      const backMat = new THREE.MeshStandardMaterial({
        map: backTex,
        metalness: 0.04,
        roughness: 0.78,
      });

      const mesh = new THREE.Mesh(geometry, [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]);
      this.coinMesh = mesh;
      this.pivot.add(mesh);
      return;
    }

    const radius = 1.45;
    const ratio = Math.min(Math.max(config.thicknessMm / config.diameterMm, 0.045), 0.16);
    const thickness = radius * 2 * ratio;

    const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 96, 1, false);
    const preset = METAL_PRESETS[config.metalCategory] ?? METAL_PRESETS.Silver;

    const rimBump = createReededBumpTexture(config.edge);
    const rimMaterial = new THREE.MeshStandardMaterial({
      color: preset.color,
      metalness: preset.metalness,
      roughness: preset.roughness,
      bumpMap: rimBump,
      bumpScale: rimBump ? 0.035 : 0,
    });

    const loadFaceTex = (url: string, isReverse: boolean) => {
      const tex = this.textureLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      tex.center.set(0.5, 0.5);
      // CylinderGeometry cap UVs map u=cos(theta), v=±sin(theta), which puts the top of
      // the texture at +X (90° CW) once the cylinder is rotated +PI/2 around X.
      // Rotating UVs by +PI/2 aligns both obverse and reverse upright.
      const baseRotation = Math.PI / 2;
      if (isReverse) {
        tex.rotation = config.alignment === 'coin' ? baseRotation + Math.PI : baseRotation;
      } else {
        tex.rotation = baseRotation;
      }
      return tex;
    };

    const obvTex = loadFaceTex(config.obverse, false);
    const revTex = loadFaceTex(config.reverse, true);

    const obvBump = config.obverseBump ? loadFaceTex(config.obverseBump, false) : undefined;
    const revBump = config.reverseBump ? loadFaceTex(config.reverseBump, true) : undefined;

    const obverseMaterial = new THREE.MeshStandardMaterial({
      map: obvTex,
      bumpMap: obvBump ?? obvTex,
      bumpScale: 0.035,
      metalness: preset.metalness * 0.45,
      roughness: Math.max(0.32, preset.roughness + 0.08),
    });

    const reverseMaterial = new THREE.MeshStandardMaterial({
      map: revTex,
      bumpMap: revBump ?? revTex,
      bumpScale: 0.035,
      metalness: preset.metalness * 0.45,
      roughness: Math.max(0.32, preset.roughness + 0.08),
    });

    const mesh = new THREE.Mesh(geometry, [rimMaterial, obverseMaterial, reverseMaterial]);
    // Rotate so top cap (obverse) faces +Z toward camera
    mesh.rotation.x = Math.PI / 2;

    this.coinMesh = mesh;
    this.pivot.add(mesh);
  }

  public setAutoSpin(enabled: boolean) {
    this.autoSpin = enabled;
  }

  public toggleAutoSpin(): boolean {
    this.autoSpin = !this.autoSpin;
    return this.autoSpin;
  }

  public snapTo(view: 'obverse' | 'reverse' | 'edge') {
    this.autoSpin = false;
    if (view === 'obverse') {
      this.targetRotY = 0;
      this.targetRotX = 0;
    } else if (view === 'reverse') {
      this.targetRotY = Math.PI;
      this.targetRotX = 0;
    } else if (view === 'edge') {
      this.targetRotY = Math.PI / 2;
      this.targetRotX = 0.08;
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';

    dom.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture(e.pointerId);
    });

    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.hoverTiltY = nx * 0.14;
      this.hoverTiltX = ny * 0.1;

      if (!this.isDragging) return;
      const dx = e.clientX - this.pointerDownX;
      const dy = e.clientY - this.pointerDownY;
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      this.targetRotY += dx * 0.012;
      this.targetRotX = Math.max(-1.1, Math.min(1.1, this.targetRotX + dy * 0.01));
    });

    const endDrag = () => {
      this.isDragging = false;
      dom.style.cursor = 'grab';
    };

    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);
    dom.addEventListener('pointerleave', () => {
      this.hoverTiltX = 0;
      this.hoverTiltY = 0;
    });
  }

  private handleResize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);

    if (this.autoSpin && !this.isDragging) {
      this.targetRotY += 0.0055;
    }

    const goalY = this.targetRotY + (this.isDragging ? 0 : this.hoverTiltY);
    const goalX = this.targetRotX + (this.isDragging ? 0 : this.hoverTiltX);

    this.currentRotY += (goalY - this.currentRotY) * 0.09;
    this.currentRotX += (goalX - this.currentRotX) * 0.09;

    this.pivot.rotation.y = this.currentRotY;
    this.pivot.rotation.x = this.currentRotX;

    this.renderer.render(this.scene, this.camera);
  };

  public destroy() {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.dispose();
  }
}
