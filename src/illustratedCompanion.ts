import { illustratedCharacter, type IllustratedCharacter } from './illustratedCharacters';
import { CODING_BUDDY_ID } from './characterCapabilities';
import { drawCompanionArm, type CompanionBounds, type CompanionHand, type CompanionPoint, type CompanionPose } from './companionPose';
import type { ShowcaseFrame } from './companionShowcase';
import { paintCompanionShowcase } from './companionShowcasePaint';

export interface CompanionFrame {
  now: number;
  elapsed: number;
  width: number;
  height: number;
  sleep: number;
  privacy: boolean;
  pet: number;
  tilt: number;
  dt: number;
  offsetY?: number;
  bodyBaseY?: number;
  bodyHeight?: number;
  headphones: boolean;
  pose: CompanionPose;
  leftHand: CompanionHand;
  rightHand: CompanionHand;
  strikeAnchors?: Record<'left' | 'right', CompanionPoint>;
  showcase: ShowcaseFrame;
}

const GRID_X = 24;
const GRID_Y = 32;
const MESH_SCALE = 0.92;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const influence = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  Math.pow(Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2), 2);

/** One image, one deformable mesh, one draw call. The desk and legs stay anchored. */
class PortraitMesh {
  readonly canvas = document.createElement('canvas');
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly position: WebGLBuffer;
  private readonly uvBuffer: WebGLBuffer;
  private readonly indexBuffer: WebGLBuffer;
  private readonly texture: WebGLTexture;
  readonly vertices = new Float32Array((GRID_X + 1) * (GRID_Y + 1) * 2);
  private readonly indexCount: number;

  constructor(image: HTMLImageElement) {
    const gl = this.canvas.getContext('webgl', {
      alpha: true, premultipliedAlpha: true, antialias: false,
      depth: false, stencil: false, preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL portrait mesh is unavailable');
    const maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if(image.naturalWidth>maxTexture||image.naturalHeight>maxTexture)throw new Error('Portrait exceeds this GPU texture limit');
    this.gl = gl;
    try {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Could not allocate portrait shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(message ?? 'Portrait shader compilation failed');
      }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER,
      `attribute vec2 aPosition; attribute vec2 aUv; varying vec2 vUv; void main(){vUv=aUv;gl_Position=vec4((aPosition.x*2.0-1.0)*${MESH_SCALE},(1.0-aPosition.y*2.0)*${MESH_SCALE},0.0,1.0);}`);
    const fragment = compile(gl.FRAGMENT_SHADER,
      'precision mediump float; varying vec2 vUv; uniform sampler2D uImage; void main(){gl_FragColor=texture2D(uImage,vUv);}');
    const program = gl.createProgram();
    if (!program) throw new Error('Could not allocate portrait program');
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      throw new Error('Portrait shader link failed');
    }
    this.program = program;
    gl.useProgram(program);
    const allocate = () => {
      const buffer = gl.createBuffer();
      if (!buffer) throw new Error('Could not allocate portrait mesh buffer');
      return buffer;
    };
    this.position = allocate();
    this.uvBuffer = allocate();
    this.indexBuffer = allocate();
    const uv = new Float32Array(this.vertices.length);
    for (let y = 0; y <= GRID_Y; y++) {
      for (let x = 0; x <= GRID_X; x++) {
        const i = (y * (GRID_X + 1) + x) * 2;
        uv[i] = x / GRID_X;
        uv[i + 1] = y / GRID_Y;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.position);
    gl.bufferData(gl.ARRAY_BUFFER, this.vertices.byteLength, gl.DYNAMIC_DRAW);
    const positionLocation = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    const uvLocation = gl.getAttribLocation(program, 'aUv');
    gl.enableVertexAttribArray(uvLocation);
    gl.vertexAttribPointer(uvLocation, 2, gl.FLOAT, false, 0, 0);
    const indices: number[] = [];
    for (let y = 0; y < GRID_Y; y++) {
      for (let x = 0; x < GRID_X; x++) {
        const a = y * (GRID_X + 1) + x;
        const b = a + GRID_X + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    this.indexCount = indices.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const texture = gl.createTexture();
    if (!texture) throw new Error('Could not allocate portrait texture');
    this.texture = texture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, 'uImage'), 0);
    gl.clearColor(0, 0, 0, 0);
    } catch (error) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      throw error;
    }
  }

  render(width: number, height: number): void {
    const gl = this.gl;
    if (gl.isContextLost()) throw new Error('Portrait WebGL context was lost');
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.position);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertices);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  release(): void {
    const gl = this.gl;
    gl.deleteTexture(this.texture);
    gl.deleteBuffer(this.position);
    gl.deleteBuffer(this.uvBuffer);
    gl.deleteBuffer(this.indexBuffer);
    gl.deleteProgram(this.program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.canvas.width = this.canvas.height = 0;
  }
}

export class IllustratedCompanionRenderer {
  private image: HTMLImageElement | null = null;
  private handImages: Record<'left' | 'right', HTMLImageElement | null> = { left: null, right: null };
  private armImages: Record<'left' | 'right', HTMLImageElement | null> = { left: null, right: null };
  character: IllustratedCharacter = illustratedCharacter(CODING_BUDDY_ID);
  private mesh: PortraitMesh | null = null;
  private generation = 0;
  private failed = false;
  private failedDefinition: IllustratedCharacter | null = null;
  private readonly hands: Record<'left' | 'right', CompanionPoint | null> = { left: null, right: null };

  constructor(private readonly onReady: () => void) {}

  setCharacter(id: string): void {
    const next = illustratedCharacter(id);
    if (this.character === next || this.failedDefinition === next) return;
    this.release();
    this.failedDefinition = null;
    this.character = next;
  }

  release(): void {
    this.generation++;
    if (this.image) {
      this.image.onload = this.image.onerror = null;
      this.image.src = '';
    }
    this.image = null;
    for (const images of [this.handImages, this.armImages]) {
      for (const side of ['left', 'right'] as const) {
        const image = images[side];
        if (image) { image.onload = image.onerror = null; image.src = ''; }
        images[side] = null;
      }
    }
    this.mesh?.release();
    this.mesh = null;
    this.failed = false;
    this.hands.left = this.hands.right = null;
  }

  private load(): void {
    if (this.image || this.failed) return;
    const generation = ++this.generation;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    this.image = image;
    image.onload = () => {
      if (generation !== this.generation) return;
      try { this.mesh = new PortraitMesh(image); }
      catch (error) { console.warn('[coding-buddy] Using static portrait fallback', error); }
      this.onReady();
    };
    image.onerror = () => {
      if (generation !== this.generation) return;
      if (this.character.id.startsWith('pkg-')) {
        const unavailable=this.character;
        this.release();this.failedDefinition=unavailable;
        this.character=illustratedCharacter(CODING_BUDDY_ID);
        console.warn('[character-library] Unavailable image; showing AEcru until repair');
        this.load();this.onReady();return;
      }
      this.failed = true;
      console.error('[coding-buddy] Portrait could not be loaded');
      this.onReady();
    };
    image.src = this.character.body;
    for (const side of ['left', 'right'] as const) {
      for (const [images, sprite] of [[this.handImages, this.character.hands[side]],
        [this.armImages, this.character.forearms?.[side]]] as const) {
        if (!sprite) continue;
        const part = new Image(); images[side] = part;
        part.crossOrigin = 'anonymous';
        part.onload = () => { if (generation === this.generation) this.onReady(); };
        part.onerror = () => { if (generation === this.generation) console.warn('[companion] Limb image unavailable', this.character.id, side); };
        part.src = sprite.url;
      }
    }
  }

  static bounds(width: number, height: number, characterId = CODING_BUDDY_ID) {
    const h = Math.min(370, height - 28);
    const w = h * illustratedCharacter(characterId).aspect;
    return { x: (width - w) / 2, y: height - h - 12, w, h };
  }

  geometry(frame: CompanionFrame) {
    const b = IllustratedCompanionRenderer.bounds(frame.width, frame.height, this.character.id);
    if (frame.bodyBaseY !== undefined) {
      const h = frame.bodyHeight ?? 250;
      const w = h * this.character.aspect;
      return { x: (frame.width - w) / 2, y: frame.bodyBaseY - h, w, h };
    }
    return { ...b, y: b.y + (frame.offsetY ?? 0) };
  }

  private deform(x: number, y: number, f: CompanionFrame): CompanionPoint {
    const p = f.pose;
    const breath = Math.sin(f.elapsed * (f.sleep > 0.5 ? 1.7 : 2.3));
    const head = 1 - smooth((y - 0.43) / 0.12);
    const torso = influence(x, y, 0.5, 0.64, 0.4, 0.24);
    const drag = clamp(p.scruff);
    const tilt = clamp(f.tilt * 0.45 + p.boopShake * 0.07, -0.16, 0.16);
    const dx = x - this.character.headPivot.x, dy = y - this.character.headPivot.y;
    let nx = x + head * (-dy * Math.sin(tilt) + dx * (Math.cos(tilt) - 1) + p.faceTurn * 0.0006);
    let ny = y + head * (dx * Math.sin(tilt) + dy * (Math.cos(tilt) - 1)
      - breath * 0.0025 + p.nod * 0.02 + p.bob * 0.002);
    nx += torso * ((x - 0.5) * (breath * 0.007 + p.squash * 0.02));
    ny += torso * (-breath * 0.0035 + p.squash * 0.006);
    ny += head * f.showcase.lean * .022 + torso * f.showcase.lean * .012;
    nx += torso * (x - .5) * f.showcase.lean * .035;
    const bodyHeight = f.bodyHeight ?? Math.min(370, f.height - 28);
    ny -= f.showcase.jump / Math.max(1, bodyHeight);
    const tension = f.showcase.suspended ? 0 : Math.max(f.showcase.expression, p.angry);
    const shake = tension * tension;
    nx += head * shake * Math.sin(f.elapsed * 25) * 0.014;
    ny += head * shake * Math.sin(f.elapsed * 18) * 0.006;
    const lower = smooth((y - 0.43) / 0.4);
    nx += lower * drag * Math.sin(p.swing) * 0.06;
    ny += lower * drag * 0.012;
    for (const side of [-1, 1]) {
      const leg = influence(x, y, 0.5 + side * 0.16, 0.91, 0.25, 0.16);
      const legMotion = Math.max(drag, p.tap * 0.35);
      nx += leg * legMotion * Math.sin(f.elapsed * 5 + side * 1.4 + p.swing) * 0.035;
      ny += leg * legMotion * Math.cos(f.elapsed * 5 + side * 1.4) * 0.012;
    }
    const leftEye = influence(x, y, this.character.eyes.left.x, this.character.eyes.left.y, 0.045, 0.036);
    const rightEye = influence(x, y, this.character.eyes.right.x, this.character.eyes.right.y, 0.045, 0.036);
    const eyes = leftEye + rightEye;
    nx += eyes * p.lookX * 0.003 + (leftEye - rightEye) * p.crossEye * 0.006;
    ny += eyes * p.lookY * 0.002;
    return { x: nx, y: ny };
  }

  project(x: number, y: number, frame: CompanionFrame): CompanionPoint {
    const b = this.geometry(frame);
    const p = this.deform(x, y, frame);
    return { x: b.x + p.x * b.w, y: b.y + p.y * b.h };
  }

  shoulder(side: 'left' | 'right', frame: CompanionFrame): CompanionPoint {
    const point = this.character.shoulders[side];
    return this.project(point.x, point.y, frame);
  }

  renderBody(ctx: CanvasRenderingContext2D, frame: CompanionFrame): void {
    this.load();
    const b = this.geometry(frame);
    const image = this.image;
    if (!image?.complete || image.naturalWidth === 0) return;
    if (this.mesh) {
      for (let gy = 0; gy <= GRID_Y; gy++) {
        for (let gx = 0; gx <= GRID_X; gx++) {
          const p = this.deform(gx / GRID_X, gy / GRID_Y, frame);
          const i = (gy * (GRID_X + 1) + gx) * 2;
          this.mesh.vertices[i] = p.x;
          this.mesh.vertices[i + 1] = p.y;
        }
      }
      try {
        const pixels = Math.round(Math.min(700, Math.max(350, b.w * 2)));
        this.mesh.render(pixels, Math.round(pixels / this.character.aspect));
        const margin = (1 / MESH_SCALE - 1) / 2;
        ctx.drawImage(this.mesh.canvas, b.x - b.w * margin, b.y - b.h * margin,
          b.w / MESH_SCALE, b.h / MESH_SCALE);
      } catch (error) {
        console.warn('[coding-buddy] Portrait mesh stopped; preserving the image', error);
        this.mesh.release(); this.mesh = null;
        ctx.drawImage(image, b.x, b.y, b.w, b.h);
      }
    } else {
      ctx.drawImage(image, b.x, b.y, b.w, b.h);
    }
    const p = frame.pose;
    const close = frame.privacy ? 1 : clamp(Math.max(p.blink, frame.sleep, p.doze, p.squint * 0.8, p.groom * 0.35, p.bliss * 0.7,
      frame.showcase.cue === 'idle10' ? frame.showcase.opacity : 0));
    if (close > 0.06) {
      for (const eye of Object.values(this.character.eyes)) {
        const point = this.project(eye.x, eye.y, frame);
        if (this.character.photographic) {
          const blink = this.character.blink ?? { w: .104, h: .05, y: .06 };
          ctx.save(); ctx.beginPath(); ctx.ellipse(point.x, point.y, b.w * blink.w / 2, b.h * blink.h * .46, 0, 0, Math.PI * 2); ctx.clip();
          const sw = image.naturalWidth * blink.w, sh = image.naturalHeight * blink.h;
          ctx.drawImage(image, image.naturalWidth * eye.x - sw / 2, image.naturalHeight * (eye.y - blink.y), sw, sh,
            point.x - b.w * blink.w / 2, point.y - b.h * blink.h * .46, b.w * blink.w, b.h * blink.h * .92 * close);
          ctx.restore();
        } else this.drawEyelid(ctx, point.x, point.y, b.w * 0.045, b.h * 0.042, close);
      }
    }
  }

  drawArm(ctx: CanvasRenderingContext2D, side: 'left' | 'right', shoulder: CompanionPoint,
    target: CompanionPoint, mode = 'fishing', squash = 0, hitBounds?: CompanionBounds[]): void {
    if (!this.image?.complete || this.image.naturalWidth === 0) return;
    const skin = this.character;
    drawCompanionArm(ctx, this.handImages[side], side, shoulder, target, mode, squash, hitBounds,
      skin.forearms ? { fur: this.armImages[side], furCrop: skin.forearms[side].crop, armProfile: skin.armProfile, fallbackColor: skin.limbFallbackColor,
        handCrop: skin.hands[side].crop, width: skin.handWidth, height: skin.handHeight } : undefined);
  }

  renderHands(ctx: CanvasRenderingContext2D, frame: CompanionFrame, hitBounds?: CompanionBounds[]): void {
    if (!this.image?.complete || this.image.naturalWidth === 0) return;
    for (const side of ['left', 'right'] as const) {
      const hand = side === 'left' ? frame.leftHand : frame.rightHand;
      const sign = side === 'left' ? -1 : 1;
      let target = { ...hand.pos };
      const shoulder = this.shoulder(side, frame);
      if (hand.mode === 'privacy') {
        const point = this.character.eyes[side];
        const eye = this.project(point.x, point.y, frame);
        target = { x: eye.x, y: eye.y - 5 };
      } else if (hand.mode === 'scruff') {
        target = { x: shoulder.x + sign * 27 + Math.sin(frame.elapsed * 4 + sign) * 8,
          y: shoulder.y + 38 + Math.abs(frame.pose.swing) * 4 };
      } else if (hand.mode === 'groom') {
        const cheek = this.character.photographic ? this.project(this.character.mouth.x + sign * .12, this.character.mouth.y - .035, frame) : this.project(side === 'left' ? .36 : .66, .415, frame);
        target = { x: cheek.x + Math.sin(frame.elapsed * 8) * 4, y: cheek.y + Math.cos(frame.elapsed * 8) * 6 };
      } else if (hand.mode === 'stretch') {
        const head = this.project(this.character.photographic ? this.character.head.x : .5, .12, frame);
        target = { x: shoulder.x + sign * 40, y: head.y + 12 };
      } else if ((hand.mode === 'idle' || hand.mode === 'curled') && frame.sleep > 0.5) {
        target = this.project(0.5 + sign * 0.08, 0.78, frame);
      } else if ((hand.mode === 'idle' || hand.mode === 'curled') && frame.pose.tap > 0.05) {
        target.y -= frame.pose.tap * (side === 'right' ? 20 : 6);
      }
      const q = frame.showcase;
      let renderedMode = hand.mode;
      let impactSquash = hand.impactSquash;
      const priorityGesture = q.cue && ['idle3','idle6','milestone','countdown','feed'].includes(q.cue);
      const canGesture = !frame.privacy && !frame.pose.dragging
        && !['privacy','scruff','treat','peek','gamepad','mouse'].includes(hand.mode)
        && (priorityGesture || !['stretch','groom'].includes(hand.mode));
      if (canGesture) {
        if (priorityGesture) renderedMode = q.cue === 'milestone' || q.cue === 'countdown' ? 'stretch' : 'showcase';
        const desk = this.project(0.5, 0.79, frame);
        if (q.rage > .05 && !priorityGesture && frame.strikeAnchors) {
          const strike = ['poke', 'held', 'hold'].includes(hand.mode) ? hand.pos : frame.strikeAnchors[side];
          target = { x: target.x + (strike.x - target.x) * q.rage,
            y: target.y + (strike.y - target.y) * q.rage - q.lift + q.impact * 3 };
          renderedMode = 'keyboard-rage';impactSquash += q.impact;
        }
        else if (q.easingFrom === 3 && q.relief > 0 && !q.cue && side === 'right'
          && (hand.mode === 'idle' || hand.mode === 'curled')) {
          const brow = this.project(this.character.eyes.right.x + .1 - .2 * q.relief, this.character.eyes.right.y - .07, frame);
          const reach = Math.min(1, q.relief * 1.7);
          target = { x: target.x + (brow.x - target.x) * reach, y: target.y + (brow.y - target.y) * reach };
          renderedMode = 'showcase';
        }
        else if (q.cue === 'space') target.y -= q.jump * 0.8;
        else if (q.cue === 'enter' && side === 'right' && q.progress > 0.2) {
          target = { x: desk.x + 52, y: desk.y + 2 - Math.sin(q.progress * Math.PI) * 15 };
        } else if (q.cue === 'erase' && side === 'left') {
          target = { x: desk.x + Math.sin(q.progress * Math.PI * 4) * 22, y: desk.y - 4 };
        } else if (q.cue === 'idle3' && side === 'right') {
          const phone = this.project(0.73, 0.56, frame);target = { x: phone.x + 1, y: phone.y + 20 };
        } else if (q.cue === 'idle6' && side === 'left') {
          const note = this.project(0.25,0.37,frame);target = { x: note.x, y: note.y + 15 };
        } else if (q.cue === 'milestone' || q.cue === 'countdown') {
          if (side === 'right') { const head = this.project(0.78,0.21,frame);target = { x: head.x + Math.sin(q.progress * 24) * 11, y: head.y }; }
        } else if (q.cue === 'feed') {
          const mouth = this.project(this.character.mouth.x,this.character.mouth.y,frame);target = { x: mouth.x + sign * 18, y: mouth.y + 24 + Math.sin(frame.elapsed*10)*2 };
        } else if (q.smoke > 0.1) target.y -= Math.max(0, Math.sin(frame.elapsed * 25 + sign)) * 7 * q.smoke;
      }
      const previous = this.hands[side] ?? target;
      const follow = 1 - Math.exp(-38 * Math.max(0.001, Math.min(0.05, frame.dt)));
      previous.x += (target.x - previous.x) * follow;
      previous.y += (target.y - previous.y) * follow;
      this.hands[side] = previous;
      this.drawArm(ctx, side, shoulder, previous, renderedMode, impactSquash, hitBounds);
    }
  }

  renderEffects(ctx: CanvasRenderingContext2D, frame: CompanionFrame): void {
    if (frame.privacy) return;
    const p = frame.pose;
    const b = this.geometry(frame);
    if (frame.headphones) {
      const left = this.project(0.23, 0.37, frame);
      const right = this.project(0.77, 0.35, frame);
      const top = this.project(0.50, 0.035, frame);
      ctx.save();
      ctx.lineCap = 'round';ctx.strokeStyle = '#111927';ctx.lineWidth = 10;
      ctx.beginPath();ctx.moveTo(left.x, left.y);
      ctx.bezierCurveTo(left.x - 7, top.y - 18, right.x + 7, top.y - 18, right.x, right.y);ctx.stroke();
      ctx.strokeStyle = '#53617a';ctx.lineWidth = 2;
      ctx.beginPath();ctx.moveTo(left.x - 3, left.y - 8);
      ctx.bezierCurveTo(left.x - 6, top.y - 20, right.x + 6, top.y - 20, right.x + 3, right.y - 8);ctx.stroke();
      for (const ear of [left, right]) {
        ctx.fillStyle = '#1c2b40';ctx.strokeStyle = '#72dbe5';ctx.lineWidth = 1.2;
        ctx.beginPath();ctx.ellipse(ear.x, ear.y, 9, 16, -0.08, 0, Math.PI * 2);ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }
    const mouth = this.project(this.character.mouth.x, this.character.mouth.y, frame);
    if (!this.character.photographic && (p.yawn > 0.06 || p.snack)) {
      const opening = p.snack ? 0.18 + Math.abs(Math.sin(p.snackPhase)) * 0.22 : p.yawn;
      ctx.fillStyle = '#61362f';
      ctx.beginPath();ctx.ellipse(mouth.x, mouth.y, 4 + opening * 3, 2 + opening * 9, 0, 0, Math.PI * 2);ctx.fill();
      ctx.fillStyle = '#ed9e9c';
      ctx.beginPath();ctx.ellipse(mouth.x, mouth.y + p.yawn * 5, 3.5, 2, 0, 0, Math.PI * 2);ctx.fill();
    }
    if (p.boop > 0.05) {
      const nose = this.project(this.character.nose.x, this.character.nose.y, frame);
      ctx.fillStyle = `rgba(242,137,128,${Math.min(0.55, p.boop * 0.5)})`;
      ctx.beginPath();ctx.ellipse(nose.x, nose.y, 6, 4, 0, 0, Math.PI * 2);ctx.fill();
    }
    const { relief, easingFrom } = frame.showcase;
    if (relief > 0 && (easingFrom === 1 || easingFrom === 5)) {
      ctx.save();
      ctx.globalAlpha *= relief;
      ctx.strokeStyle = '#b9dfec';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      const x = mouth.x + 15 + relief * 12;
      for (const offset of [-4, 4]) {
        ctx.beginPath();
        ctx.moveTo(x, mouth.y + offset);
        ctx.quadraticCurveTo(x + 10, mouth.y + offset + 8, x + 19, mouth.y + offset * 1.8);
        ctx.stroke();
      }
      ctx.restore();
    }
    const browTension = Math.max(p.angry, frame.showcase.suspended ? 0 : frame.showcase.expression);
    if (!this.character.photographic && (browTension > 0.08 || p.curious > 0.25 || p.impatient > 0.1)) {
      for (const side of [-1, 1]) {
        const eye = this.project(side < 0 ? 0.427 : 0.596, 0.307, frame);
        ctx.strokeStyle = '#352b29';ctx.lineWidth = 2.5;ctx.lineCap = 'round';
        const slope = Math.max(browTension, p.impatient) * side * 4;
        ctx.beginPath();ctx.moveTo(eye.x - 10, eye.y - slope);
        ctx.quadraticCurveTo(eye.x, eye.y - p.curious * 5, eye.x + 10, eye.y + slope);ctx.stroke();
      }
    }
    if (p.dizzy > 0.08) {
      for (const side of [-1, 1]) {
        const point = this.character.eyes[side < 0 ? 'left' : 'right'];
        const eye = this.project(point.x, point.y, frame);
        ctx.strokeStyle = `rgba(86,56,41,${clamp(p.dizzy)})`;ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 40; i++) {
          const a = i * 0.38 + p.dizzyPhase, radius = i * 0.18;
          const x = eye.x + Math.cos(a) * radius, y = eye.y + Math.sin(a) * radius;
          if (i === 0) ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        ctx.stroke();
      }
    }
    if (frame.sleep > 0.3 || p.doze > 0.45) {
      ctx.save();ctx.fillStyle = '#69cedb';ctx.font = 'bold 13px system-ui';
      ctx.globalAlpha = clamp(Math.max(frame.sleep, p.doze));
      ctx.fillText('Z', b.x + b.w * 0.82, b.y + b.h * 0.21 - Math.sin(frame.elapsed * 1.6) * 5);
      ctx.font = 'bold 9px system-ui';ctx.fillText('z', b.x + b.w * 0.87, b.y + b.h * 0.16);ctx.restore();
    }
    if (p.chin > 0.2 || frame.pet > 0.4 || p.bliss > 0.2) {
      const point = this.project(0.77, 0.28, frame);
      const bob = Math.sin(frame.elapsed * 3) * 3;
      ctx.save();ctx.translate(point.x, point.y - bob);ctx.fillStyle = '#e88c9b';
      ctx.beginPath();ctx.moveTo(0,5);ctx.bezierCurveTo(-13,-2,-6,-11,0,-4);
      ctx.bezierCurveTo(6,-11,13,-2,0,5);ctx.fill();ctx.restore();
    }
    paintCompanionShowcase(ctx, frame, (x,y) => this.project(x,y,frame), this.character);
  }

  private drawEyelid(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, close: number): void {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.09, 0, Math.PI * 2);
    ctx.clip();
    const skin = ctx.createLinearGradient(x, y - ry, x, y + ry);
    skin.addColorStop(0, '#efb88f');
    skin.addColorStop(1, '#ffd5ad');
    ctx.fillStyle = skin;
    ctx.fillRect(x - rx * 1.4, y - ry * 1.2, rx * 2.8, ry * 2.4 * close);
    const lidY = y - ry + ry * 1.2 * close;
    ctx.strokeStyle = '#51362c';
    ctx.lineWidth = Math.max(0.65, rx * 0.075);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.86, lidY - ry * 0.12);
    ctx.quadraticCurveTo(x, lidY + ry * 0.24, x + rx * 0.86, lidY - ry * 0.12);
    ctx.stroke();
    ctx.restore();
  }

}
