import * as THREE from 'three';

/**
 * Generates crisp, lightweight procedural CanvasTextures so every material in
 * the bedroom, studio office, and miniature city feels tactile and handcrafted
 * without depending on external image assets.
 */
export class ProceduralTextures {
  private cache = new Map<string, THREE.CanvasTexture>();

  private createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    return [canvas, ctx];
  }

  private finalize(
    key: string,
    canvas: HTMLCanvasElement,
    repeatX = 1,
    repeatY = 1,
    srgb = true
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (srgb) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    this.cache.set(key, tex);
    return tex;
  }

  woodPlanks(
    baseHex = '#b88352',
    darkHex = '#8d5d36',
    repeatX = 6,
    repeatY = 6
  ): THREE.CanvasTexture {
    const key = `wood_${baseHex}_${darkHex}_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    const plankRows = 8;
    const plankH = 512 / plankRows;

    for (let r = 0; r < plankRows; r++) {
      const y = r * plankH;
      const shade = (r % 3 - 1) * 8;
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, y, 512, plankH);

      // Subtle tonal variation per plank
      ctx.fillStyle = shade >= 0 ? `rgba(255,245,225,${shade / 220})` : `rgba(50,25,10,${-shade / 160})`;
      ctx.fillRect(0, y, 512, plankH);

      // Wood grain streaks
      ctx.strokeStyle = darkHex;
      ctx.globalAlpha = 0.22;
      for (let g = 0; g < 18; g++) {
        ctx.lineWidth = 0.8 + (g % 3) * 0.5;
        ctx.beginPath();
        const gy = y + ((g + 0.5) / 18) * plankH;
        ctx.moveTo(0, gy);
        for (let x = 0; x <= 512; x += 32) {
          const wave = Math.sin(x * 0.02 + r * 2.1 + g) * 2.2;
          ctx.lineTo(x, gy + wave);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Plank seams
      ctx.strokeStyle = 'rgba(42, 24, 12, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();

      // Vertical plank joint
      const jointX = ((r * 173 + 90) % 440) + 36;
      ctx.beginPath();
      ctx.moveTo(jointX, y);
      ctx.lineTo(jointX, y + plankH);
      ctx.stroke();
    }

    return this.finalize(key, canvas, repeatX, repeatY);
  }

  wovenRug(): THREE.CanvasTexture {
    const key = 'woven_rug';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#dec4a1';
    ctx.fillRect(0, 0, 512, 512);

    // Outer deep terracotta border
    ctx.strokeStyle = '#a83c24';
    ctx.lineWidth = 36;
    ctx.strokeRect(24, 24, 464, 464);

    // Inner peacock teal & warm amber geometric bands
    ctx.strokeStyle = '#1b585e';
    ctx.lineWidth = 14;
    ctx.strokeRect(58, 58, 396, 396);

    ctx.strokeStyle = '#cf8a25';
    ctx.lineWidth = 7;
    ctx.strokeRect(76, 76, 360, 360);

    // Diamond motifs across center
    ctx.fillStyle = '#b5452a';
    for (let gx = 128; gx <= 384; gx += 64) {
      for (let gy = 128; gy <= 384; gy += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, gy - 18);
        ctx.lineTo(gx + 18, gy);
        ctx.lineTo(gx, gy + 18);
        ctx.lineTo(gx - 18, gy);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f2deb8';
        ctx.beginPath();
        ctx.arc(gx, gy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b5452a';
      }
    }

    // Fine woven thread texture
    ctx.fillStyle = 'rgba(65, 45, 30, 0.06)';
    for (let i = 0; i < 512; i += 4) {
      ctx.fillRect(0, i, 512, 1);
      ctx.fillRect(i, 0, 1, 512);
    }

    return this.finalize(key, canvas, 1, 1);
  }

  paperGrain(): THREE.CanvasTexture {
    const key = 'paper_grain';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#faf6ee';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle warm notebook faint lines & paper fibers
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const len = 3 + Math.random() * 10;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(180, 165, 145, 0.14)' : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (Math.random() - 0.5) * 3);
      ctx.stroke();
    }

    // Subtle ruled notebook accent lines
    ctx.strokeStyle = 'rgba(116, 165, 205, 0.24)';
    ctx.lineWidth = 1.5;
    for (let y = 24; y < 512; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    // Red margin line
    ctx.strokeStyle = 'rgba(220, 100, 92, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 512);
    ctx.stroke();

    return this.finalize(key, canvas, 1, 1);
  }

  blueprint(): THREE.CanvasTexture {
    const key = 'blueprint';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#0d3661';
    ctx.fillRect(0, 0, 512, 512);

    // Technical grid
    ctx.strokeStyle = 'rgba(180, 228, 255, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Architectural drafting geometry (circles, elevation towers, bridge arch)
    ctx.strokeStyle = 'rgba(235, 248, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(24, 24, 464, 464);

    // Elevation skyline sketch
    ctx.strokeRect(70, 200, 75, 220);
    ctx.strokeRect(160, 130, 90, 290);
    ctx.strokeRect(265, 240, 110, 180);
    ctx.beginPath();
    ctx.arc(380, 145, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(70, 110);
    ctx.lineTo(310, 110);
    ctx.stroke();

    // Diagonal cross-bracing
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(160, 130);
    ctx.lineTo(250, 280);
    ctx.moveTo(250, 130);
    ctx.lineTo(160, 280);
    ctx.stroke();

    return this.finalize(key, canvas, 1, 1);
  }

  studioConcrete(): THREE.CanvasTexture {
    const key = 'studio_concrete';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#9e978c';
    ctx.fillRect(0, 0, 512, 512);

    // Soft terrazzo / polished concrete speckle
    for (let i = 0; i < 3200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 0.8 + Math.random() * 2.2;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(90,85,78,0.12)';
      ctx.fillRect(x, y, r, r);
    }

    // Subtle tile expansion lines
    ctx.strokeStyle = 'rgba(100, 94, 86, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeRect(256, 256, 256, 256);

    return this.finalize(key, canvas, 8, 8);
  }

  buildingFacade(
    wallHex = '#e6ddd2',
    litColor = '#ffd88a',
    cols = 6,
    rows = 12,
    seed = 1
  ): {
    map: THREE.CanvasTexture;
    emissiveMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
  } {
    const key = `facade_${wallHex}_${cols}_${rows}_${seed}`;
    const emKey = `${key}_em`;
    if (this.cache.has(key) && this.cache.has(emKey)) {
      return {
        map: this.cache.get(key)!,
        emissiveMap: this.cache.get(emKey)!,
        roughnessMap: this.buildingRoughness(cols, rows),
        normalMap: this.buildingNormal(cols, rows),
      };
    }

    const [canvas, ctx] = this.createCanvas(512, 512);
    const [emCanvas, emCtx] = this.createCanvas(512, 512);

    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 512, 512);
    emCtx.fillStyle = '#000000';
    emCtx.fillRect(0, 0, 512, 512);

    // Subtle vertical masonry / stone-panel weathering
    const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
    vGrad.addColorStop(0, 'rgba(255,248,236,0.10)');
    vGrad.addColorStop(0.75, 'rgba(0,0,0,0)');
    vGrad.addColorStop(1, 'rgba(22,18,16,0.22)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 512, 512);

    const padX = 18;
    const padY = 16;
    // Larger, legible Art-Deco illustrated window bays (shows sunburst grilles, curtains & room silhouettes!)
    const dc = Math.min(8, Math.max(4, Math.round(cols * 0.72)));
    const dr = Math.min(12, Math.max(6, Math.round(rows * 0.58)));
    const cellW = (512 - padX * 2) / dc;
    const cellH = (512 - padY * 2) / dr;

    let s = seed * 1337 + 17;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    // Rich hand-painted masonry wash + subtle vertical weathered streaks (zero flat plastic wall!)
    for (let st = 0; st < 28; st++) {
      const sx = rand() * 512;
      ctx.fillStyle = st % 2 === 0 ? 'rgba(34, 20, 48, 0.14)' : 'rgba(255, 210, 165, 0.08)';
      ctx.fillRect(sx, 0, 8 + rand() * 24, 512);
    }

    // Subtle carved stone pilasters & spandrel bands (refined architectural rhythm)
    for (let r = 0; r <= dr; r++) {
      const ly = padY + r * cellH;
      ctx.fillStyle = 'rgba(26, 20, 32, 0.52)';
      ctx.fillRect(0, ly - 2.5, 512, 3.5);
      ctx.fillStyle = 'rgba(245, 224, 194, 0.16)';
      ctx.fillRect(0, ly - 4, 512, 1.5);
    }
    for (let c = 0; c <= dc; c++) {
      const lx = padX + c * cellW;
      ctx.fillStyle = 'rgba(28, 20, 34, 0.24)';
      ctx.fillRect(lx - 2.5, 0, 5, 512);
      ctx.fillStyle = 'rgba(255, 232, 202, 0.12)';
      ctx.fillRect(lx + 2.5, 0, 1.5, 512);
    }

    const warmTints = [litColor, '#ffc98a', '#ffe6b5', '#f2a878', '#b8dcff'];

    for (let r = 0; r < dr; r++) {
      const isMechanicalFloor = r > 1 && r < dr - 2 && r % 7 === 0;
      const isLobby = r === dr - 1;
      for (let c = 0; c < dc; c++) {
        const wx = padX + c * cellW + cellW * 0.14;
        const wy = padY + r * cellH + cellH * 0.13;
        const ww = cellW * 0.72;
        const wh = cellH * 0.74;

        // Deep recessed stone window reveal + slim weathered bronze frame
        ctx.fillStyle = '#1b1824';
        ctx.fillRect(wx - 3.5, wy - 3.5, ww + 7, wh + 7);
        ctx.strokeStyle = 'rgba(176, 146, 102, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(wx - 1.2, wy - 1.2, ww + 2.4, wh + 2.4);

        if (isMechanicalFloor) {
          ctx.fillStyle = '#1e1b26';
          ctx.fillRect(wx, wy, ww, wh);
          ctx.strokeStyle = 'rgba(128, 122, 138, 0.30)';
          for (let ly = wy + 6; ly < wy + wh; ly += 5) {
            ctx.beginPath(); ctx.moveTo(wx, ly); ctx.lineTo(wx + ww, ly); ctx.stroke();
          }
          continue;
        }

        // Richer dark-to-lit balance (~42% warm lit rooms) so dusk/golden skyline breathes organically!
        const isLit = isLobby ? rand() > 0.12 : rand() > 0.56;
        const isCoolOffice = isLit && rand() > 0.78;
        const vignette = Math.floor(rand() * 4);
        const roomGlow = isCoolOffice ? '#b8dcf5' : warmTints[Math.floor(rand() * 4)];

        // 1. Interior depth gradient (dark ceiling -> cozy illuminated mid-room!)
        const bg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (isLit) {
          bg.addColorStop(0, isCoolOffice ? '#243447' : '#3d2838');
          bg.addColorStop(0.5, roomGlow);
          bg.addColorStop(1, isCoolOffice ? '#293e52' : '#57322a');
          emCtx.fillStyle = roomGlow;
          emCtx.globalAlpha = 0.22 + rand() * 0.38;
          emCtx.fillRect(wx, wy, ww, wh);
          emCtx.globalAlpha = 1;
        } else {
          bg.addColorStop(0, '#162033');
          bg.addColorStop(0.55, '#2b4059');
          bg.addColorStop(1, '#1d2738');
        }
        ctx.fillStyle = bg;
        ctx.fillRect(wx, wy, ww, wh);

        // 2. Subtle miniature interior silhouettes (curtains, plants, blinds, cozy lamp)
        ctx.fillStyle = 'rgba(20, 14, 26, 0.58)';
        if (vignette === 0 || vignette === 1) {
          ctx.fillStyle = isLit ? 'rgba(68, 36, 44, 0.62)' : 'rgba(22, 26, 42, 0.70)';
          ctx.fillRect(wx, wy, ww * 0.18, wh);
          ctx.fillRect(wx + ww * 0.82, wy, ww * 0.18, wh);
        }
        ctx.fillStyle = 'rgba(18, 12, 24, 0.64)';
        if (vignette === 0) {
          ctx.fillRect(wx + ww * 0.40, wy + wh * 0.74, ww * 0.16, wh * 0.26);
          ctx.beginPath(); ctx.arc(wx + ww * 0.48, wy + wh * 0.65, ww * 0.14, 0, Math.PI * 2); ctx.fill();
        } else if (vignette === 1) {
          ctx.fillRect(wx + ww * 0.28, wy + wh * 0.46, ww * 0.22, wh * 0.54);
          ctx.fillRect(wx + ww * 0.62, wy + wh * 0.62, ww * 0.20, wh * 0.38);
        } else if (vignette === 2) {
          ctx.fillRect(wx + ww * 0.28, wy + wh * 0.56, ww * 0.05, wh * 0.44);
          ctx.fillRect(wx + ww * 0.20, wy + wh * 0.46, ww * 0.20, wh * 0.12);
          ctx.fillRect(wx + ww * 0.56, wy + wh * 0.74, ww * 0.24, wh * 0.26);
        } else {
          ctx.fillStyle = 'rgba(22, 20, 32, 0.50)';
          for (let by = wy + 4; by < wy + wh * 0.48; by += 5) {
            ctx.fillRect(wx, by, ww, 1.8);
          }
        }

        // 3. Soft diagonal sky-glass reflection sheen across dark & lit panes
        ctx.save();
        ctx.fillStyle = isLit ? 'rgba(210, 224, 248, 0.14)' : 'rgba(130, 178, 225, 0.26)';
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh * 0.22);
        ctx.lineTo(wx + ww * 0.60, wy);
        ctx.lineTo(wx + ww * 0.86, wy);
        ctx.lineTo(wx, wy + wh * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 4. Clean architectural slim mullions (transom + center vertical bar — zero garish triangles!)
        ctx.strokeStyle = 'rgba(54, 46, 40, 0.88)';
        ctx.lineWidth = Math.max(1.2, ww * 0.032);
        const fanY = wy + wh * 0.32;
        ctx.beginPath();
        ctx.moveTo(wx, fanY);
        ctx.lineTo(wx + ww, fanY);
        ctx.moveTo(wx + ww * 0.5, wy);
        ctx.lineTo(wx + ww * 0.5, wy + wh);
        ctx.stroke();

        // Keep stone window ledge highlight crisp along bottom sill
        ctx.fillStyle = 'rgba(235, 220, 198, 0.26)';
        ctx.fillRect(wx - 2.5, wy + wh + 0.5, ww + 5, 2.2);

        // Keep emissive dark behind mullions so glass frames read razor-sharp!
        emCtx.fillStyle = '#000000';
        emCtx.fillRect(wx + ww * 0.47, wy, ww * 0.06, wh);
        emCtx.fillRect(wx, fanY - 1.5, ww, 3);
      }
    }

    // Subtle ground-floor stone base strip
    ctx.fillStyle = 'rgba(32, 30, 28, 0.30)';
    ctx.fillRect(0, 512 - 16, 512, 16);

    return {
      map: this.finalize(key, canvas, 1, 1),
      emissiveMap: this.finalize(emKey, emCanvas, 1, 1),
      roughnessMap: this.buildingRoughness(cols, rows),
      normalMap: this.buildingNormal(cols, rows),
    };
  }

  /**
   * True tangent-space Sobel normal map generator from any grayscale height canvas.
   * Produces dramatically deeper 3D carved relief under raking sunlight than bumpMap!
   */
  private heightToNormal(key: string, src: HTMLCanvasElement, strength = 2.6, rx = 1, ry = 1): THREE.CanvasTexture {
    if (this.cache.has(key)) return this.cache.get(key)!;
    const w = src.width;
    const h = src.height;
    const sCtx = src.getContext('2d')!;
    const srcData = sCtx.getImageData(0, 0, w, h).data;

    const [outC, outCtx] = this.createCanvas(w, h);
    const outImg = outCtx.createImageData(w, h);
    const dst = outImg.data;

    const sample = (x: number, y: number) => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return srcData[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const nx = -dX;
        const ny = -dY;
        const nz = 1.0;
        const invLen = 1.0 / Math.hypot(nx, ny, nz);

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    outCtx.putImageData(outImg, 0, 0);
    return this.finalize(key, outC, rx, ry, false);
  }

  /**
   * Glossy mirror glass panes (roughness ~0.12) vs matte stone spandrels/mullions (~0.85)!
   * Makes skyscrapers genuinely reflect the outdoor sky dome like Unreal Engine!
   */
  buildingRoughness(cols = 6, rows = 12): THREE.CanvasTexture {
    const dc = Math.min(8, Math.max(4, Math.round(cols * 0.72)));
    const dr = Math.min(12, Math.max(6, Math.round(rows * 0.58)));
    const key = `facade_rough_${dc}_${dr}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [c, ctx] = this.createCanvas(256, 256);
    ctx.fillStyle = 'rgb(214,214,214)'; // Matte painted stone wall
    ctx.fillRect(0, 0, 256, 256);
    const padX = 9, padY = 8;
    const cw = (256 - padX * 2) / dc;
    const ch = (256 - padY * 2) / dr;
    ctx.fillStyle = 'rgb(28,28,28)'; // Mirror-smooth reflective glass bay!
    for (let r = 0; r < dr; r++) {
      for (let col = 0; col < dc; col++) {
        ctx.fillRect(padX + col * cw + cw * 0.15, padY + r * ch + ch * 0.14, cw * 0.70, ch * 0.72);
      }
    }
    return this.finalize(key, c, 1, 1, false);
  }

  buildingNormal(cols = 6, rows = 12): THREE.CanvasTexture {
    const dc = Math.min(8, Math.max(4, Math.round(cols * 0.72)));
    const dr = Math.min(12, Math.max(6, Math.round(rows * 0.58)));
    const key = `facade_norm_${dc}_${dr}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [c, ctx] = this.createCanvas(256, 256);
    ctx.fillStyle = 'rgb(228,228,228)'; // Proud stone spandrels & pilasters
    ctx.fillRect(0, 0, 256, 256);
    const padX = 9, padY = 8;
    const cw = (256 - padX * 2) / dc;
    const ch = (256 - padY * 2) / dr;
    for (let r = 0; r < dr; r++) {
      for (let col = 0; col < dc; col++) {
        const wx = padX + col * cw + cw * 0.15;
        const wy = padY + r * ch + ch * 0.14;
        const ww = cw * 0.70, wh = ch * 0.72;
        ctx.fillStyle = 'rgb(42,42,42)'; // Deep recessed window bay catching sun!
        ctx.fillRect(wx, wy, ww, wh);
        // Raised brass fanlight transom bar & central mullion
        ctx.fillStyle = 'rgb(190,190,190)';
        ctx.fillRect(wx, wy + wh * 0.28, ww, 2);
        ctx.fillRect(wx + ww * 0.48, wy + wh * 0.28, 2, wh * 0.72);
      }
    }
    return this.heightToNormal(key, c, 3.6, 1, 1);
  }

  /**
   * Deep tangent-space normal map for carved Mughal marble & sandstone ashlar masonry.
   */
  masonryNormal(rx = 2, ry = 2): THREE.CanvasTexture {
    const key = `masonry_norm_${rx}_${ry}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [c, ctx] = this.createCanvas(256, 256);
    ctx.fillStyle = 'rgb(212,212,212)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgb(42,42,42)';
    ctx.lineWidth = 4;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = off; x < 256; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
      }
    }
    // Carved recessed horizontal frieze band
    ctx.fillStyle = 'rgb(110,110,110)';
    ctx.fillRect(0, 120, 256, 12);
    return this.heightToNormal(key, c, 3.4, rx, ry);
  }

  /**
   * Deep tangent-space normal map matching tajMarbleFacade()'s carved iwans & niches.
   */
  tajNormal(): THREE.CanvasTexture {
    const key = 'taj_normal_map';
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [c, ctx] = this.createCanvas(256, 256);
    ctx.fillStyle = 'rgb(228,228,228)';
    ctx.fillRect(0, 0, 256, 256);
    // Masonry joints
    ctx.strokeStyle = 'rgb(155,155,155)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    // Deep recessed iwans matching facade layout
    const recess = (cx: number, topY: number, w: number, h: number, val: string) => {
      const hw = w * 0.5, sy = topY + h * 0.36;
      ctx.fillStyle = val;
      ctx.beginPath();
      ctx.moveTo(cx - hw, topY + h); ctx.lineTo(cx - hw, sy);
      ctx.quadraticCurveTo(cx - hw, topY + h * 0.14, cx, topY);
      ctx.quadraticCurveTo(cx + hw, topY + h * 0.14, cx + hw, sy);
      ctx.lineTo(cx + hw, topY + h); ctx.closePath(); ctx.fill();
    };
    recess(46, 41, 46, 80, 'rgb(95,95,95)');
    recess(46, 138, 46, 99, 'rgb(95,95,95)');
    recess(210, 41, 46, 99, 'rgb(95,95,95)');
    recess(210, 138, 46, 99, 'rgb(95,95,95)');
    recess(128, 37, 89, 202, 'rgb(30,30,30)');
    // Raised inlaid frame border
    ctx.strokeStyle = 'rgb(252,252,252)';
    ctx.lineWidth = 4;
    ctx.strokeRect(9, 9, 238, 238);
    return this.heightToNormal(key, c, 4.2, 1, 1);
  }

  woodRoughness(repeatX = 6, repeatY = 6): THREE.CanvasTexture {
    const key = `wood_rough_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    const plankRows = 8;
    const plankH = 512 / plankRows;

    for (let r = 0; r < plankRows; r++) {
      const y = r * plankH;
      const baseVal = 115 + ((r * 29) % 58); // 0.45..0.68 satin hardwood variation
      ctx.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
      ctx.fillRect(0, y, 512, plankH);

      // Subtle glossy wood-grain streaks vs matte seams
      for (let g = 0; g < 16; g++) {
        const gv = Math.max(85, Math.min(205, baseVal + (g % 2 === 0 ? -18 : 22)));
        ctx.strokeStyle = `rgba(${gv},${gv},${gv},0.45)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const gy = y + ((g + 0.5) / 16) * plankH;
        ctx.moveTo(0, gy);
        for (let x = 0; x <= 512; x += 48) {
          ctx.lineTo(x, gy + Math.sin(x * 0.02 + r * 2.1 + g) * 2.0);
        }
        ctx.stroke();
      }
      // Plank seams read rough/matte
      ctx.fillStyle = 'rgb(228,228,228)';
      ctx.fillRect(0, y, 512, 3);
    }

    return this.finalize(key, canvas, repeatX, repeatY, false);
  }

  concreteBump(repeatX = 6, repeatY = 6): THREE.CanvasTexture {
    const key = `concrete_bump_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(256, 256);
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, 256, 256);
    let s = 4199;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 2400; i++) {
      const v = 90 + Math.floor(rand() * 80);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 3);
    }
    ctx.strokeStyle = 'rgb(80,80,80)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeRect(128, 128, 128, 128);

    return this.finalize(key, canvas, repeatX, repeatY, false);
  }

  cityRoad(horizontal = true): THREE.CanvasTexture {
    const key = `city_road_${horizontal ? 'h' : 'v'}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 128);
    // Warm slate asphalt with faint wheel-track sheen
    ctx.fillStyle = '#323842';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(0, 22, 512, 24);
    ctx.fillRect(0, 82, 512, 24);

    // Side curb gutter lines
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(0, 0, 512, 7);
    ctx.fillRect(0, 121, 512, 7);

    // Dashed warm amber center line
    ctx.fillStyle = '#f2c15c';
    for (let x = 22; x < 490; x += 56) {
      ctx.fillRect(x, 61, 30, 6);
    }

    // Crisp zebra crosswalk bars near each end
    ctx.fillStyle = 'rgba(244, 240, 232, 0.85)';
    for (let z = 14; z < 114; z += 18) {
      ctx.fillRect(10, z, 22, 10);
      ctx.fillRect(480, z, 22, 10);
    }

    let finalCanvas = canvas;
    if (!horizontal) {
      const [rotC, rotCtx] = this.createCanvas(128, 512);
      rotCtx.translate(128, 0);
      rotCtx.rotate(Math.PI * 0.5);
      rotCtx.drawImage(canvas, 0, 0);
      finalCanvas = rotC;
    }

    const tex = new THREE.CanvasTexture(finalCanvas);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  wallPoster(variant: 0 | 1 | 2): THREE.CanvasTexture {
    const key = `wall_poster_${variant}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(256, 320);
    ctx.fillStyle = '#f5ede0';
    ctx.fillRect(0, 0, 256, 320);

    if (variant === 0) {
      // Mid-century golden sun & origami plane poster
      ctx.fillStyle = '#1f3f5c';
      ctx.fillRect(18, 18, 220, 240);
      ctx.fillStyle = '#e87a4a';
      ctx.beginPath();
      ctx.arc(128, 128, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5d07a';
      ctx.beginPath();
      ctx.arc(128, 148, 36, 0, Math.PI * 2);
      ctx.fill();
      // Paper plane silhouette soaring across sun
      ctx.fillStyle = '#faf5ea';
      ctx.beginPath();
      ctx.moveTo(64, 152);
      ctx.lineTo(192, 92);
      ctx.lineTo(138, 174);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d4c3aa';
      ctx.beginPath();
      ctx.moveTo(64, 152);
      ctx.lineTo(192, 92);
      ctx.lineTo(118, 148);
      ctx.closePath();
      ctx.fill();
    } else if (variant === 1) {
      // Botanical leaf study poster
      ctx.fillStyle = '#dde5d5';
      ctx.fillRect(18, 18, 220, 240);
      ctx.fillStyle = '#336148';
      ctx.beginPath();
      ctx.ellipse(128, 134, 54, 78, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dde5d5';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(116, 204);
      ctx.lineTo(140, 68);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(126, 172 - i * 28);
        ctx.lineTo(86 + i * 2, 152 - i * 28);
        ctx.moveTo(130, 172 - i * 28);
        ctx.lineTo(170 - i * 2, 152 - i * 28);
        ctx.stroke();
      }
    } else {
      // Architectural skyline elevation print
      ctx.fillStyle = '#e7ddd0';
      ctx.fillRect(18, 18, 220, 240);
      const bars = [
        [36, 150, 32, 108, '#2b4a5e'],
        [74, 104, 38, 154, '#c75b3e'],
        [118, 72, 44, 186, '#3b6b78'],
        [168, 128, 52, 130, '#d9a44b'],
      ] as const;
      for (const [bx, by, bw, bh, col] of bars) {
        ctx.fillStyle = col;
        ctx.fillRect(bx, by, bw, bh);
      }
      ctx.fillStyle = '#f5ede0';
      ctx.beginPath();
      ctx.arc(140, 106, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Minimalist museum-print caption bar
    ctx.fillStyle = '#3b322b';
    ctx.fillRect(28, 276, 118, 6);
    ctx.fillStyle = '#998977';
    ctx.fillRect(28, 290, 72, 4);

    return this.finalize(key, canvas, 1, 1);
  }

  monitorScreen(): THREE.CanvasTexture {
    const key = 'monitor_screen';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 256);
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#0f1b2d');
    grad.addColorStop(1, '#1a344c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Stylized 3D CAD terrain wireframe on the architect's monitor
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      for (let x = 32; x <= 340; x += 14) {
        const y = 110 + i * 10 + Math.sin(x * 0.04 + i * 0.6) * 14;
        if (x === 32) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Sidebar UI blocks
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(365, 22, 125, 212);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(380, 40, 80, 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(380, 68, 95, 8);
    ctx.fillRect(380, 86, 65, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let k = 0; k < 5; k++) {
      ctx.fillRect(380, 115 + k * 20, 88, 10);
    }

    return this.finalize(key, canvas, 1, 1);
  }

  /**
   * Vibrant illustrated rooftop & flank billboards inspired by modern Indian metros
   * (original retro-neon designs — brings DM_Arts_ / Times Square living soul!).
   */
  cityBillboard(variant: 0 | 1 | 2 | 3): THREE.CanvasTexture {
    const key = `city_billboard_${variant}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(512, 256);

    if (variant === 0) {
      // Warm coral-gold Mumbai Bay retro travel sign
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, '#c43a2e');
      g.addColorStop(0.6, '#e66c3e');
      g.addColorStop(1, '#f2a44b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#fff5df';
      ctx.beginPath(); ctx.arc(410, 128, 72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c43a2e';
      ctx.beginPath(); ctx.arc(410, 128, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6e5';
      ctx.font = 'bold 58px sans-serif';
      ctx.fillText('MUMBAI', 28, 112);
      ctx.font = 'bold 42px sans-serif';
      ctx.fillStyle = '#ffe5a3';
      ctx.fillText('MARINE BAY', 28, 170);
      ctx.strokeStyle = '#fff6e5';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, 488, 232);
    } else if (variant === 1) {
      // Deep indigo & electric cyan-gold Hyderabad Chai & Cinema sign
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, '#14214d');
      g.addColorStop(1, '#3b266e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 7;
      ctx.strokeRect(14, 14, 484, 228);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText('CHARMINAR', 34, 108);
      ctx.fillStyle = '#7bf2e8';
      ctx.font = 'bold 38px sans-serif';
      ctx.fillText('NIGHT BAZAAR', 34, 166);
      // Warm chai cup icon
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(408, 92, 54, 62);
      ctx.strokeStyle = '#ffe8a8';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(464, 123, 14, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    } else if (variant === 2) {
      // Fresh emerald & pink-blossom Bengaluru Garden City sign
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, '#174f4c');
      g.addColorStop(1, '#2d7d62');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#ff9ec2';
      ctx.beginPath(); ctx.arc(425, 118, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd6e6';
      ctx.beginPath(); ctx.arc(390, 152, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5fff8';
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText('BENGALURU', 30, 110);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText('GARDEN SKYLINE', 30, 166);
      ctx.strokeStyle = '#ff9ec2';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, 488, 232);
    } else {
      // Vibrant violet-magenta Origami Sky-Drift ad board
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, '#2a1647');
      g.addColorStop(0.55, '#8a2be2');
      g.addColorStop(1, '#ff5c8a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.moveTo(350, 150); ctx.lineTo(474, 72); ctx.lineTo(420, 190); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 54px sans-serif';
      ctx.fillText('PAPER', 30, 112);
      ctx.fillStyle = '#fff5f8';
      ctx.fillText('DRIFT', 30, 174);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, 488, 232);
    }

    return this.finalize(key, c, 1, 1);
  }

  contactShadow(): THREE.CanvasTexture {
    const key = 'contact_shadow';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(10, 12, 22, 0.62)');
    g.addColorStop(0.55, 'rgba(10, 12, 22, 0.24)');
    g.addColorStop(1, 'rgba(10, 12, 22, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  /**
   * Makrana marble ashlar + subtle pietra dura floral inlay + pointed Mughal arch niches.
   */
  tajMarbleFacade(): THREE.CanvasTexture {
    const key = 'taj_marble_facade';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#f6efe2';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle organic Makrana marble veining
    ctx.strokeStyle = 'rgba(182, 170, 152, 0.22)';
    ctx.lineWidth = 1.5;
    for (let v = 0; v < 26; v++) {
      ctx.beginPath();
      const y0 = (v / 26) * 512;
      ctx.moveTo(0, y0);
      for (let x = 0; x <= 512; x += 32) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.018 + v * 1.4) * 8);
      }
      ctx.stroke();
    }

    // Crisp cut marble ashlar block courses
    ctx.strokeStyle = 'rgba(155, 142, 125, 0.28)';
    ctx.lineWidth = 1.2;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = offset; x < 512; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }

    // Dark slate pietra-dura calligraphy & geometric border bands
    ctx.strokeStyle = '#3c3b3d';
    ctx.lineWidth = 5;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.strokeStyle = '#8b6f4e';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, 452, 452);

    // Recessed twin-tier pointed Mughal arched niches (iwans)
    const drawPointedArch = (cx: number, topY: number, w: number, h: number, fill: string) => {
      const hw = w * 0.5;
      const springY = topY + h * 0.36;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(cx - hw, topY + h);
      ctx.lineTo(cx - hw, springY);
      ctx.quadraticCurveTo(cx - hw, topY + h * 0.14, cx, topY);
      ctx.quadraticCurveTo(cx + hw, topY + h * 0.14, cx + hw, springY);
      ctx.lineTo(cx + hw, topY + h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6f5c49';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Delicate jaali lattice screen inside dark recessed arch
      ctx.strokeStyle = 'rgba(220, 206, 184, 0.38)';
      ctx.lineWidth = 1.2;
      for (let lx = cx - hw + 10; lx < cx + hw - 6; lx += 12) {
        ctx.beginPath();
        ctx.moveTo(lx, springY);
        ctx.lineTo(lx, topY + h - 4);
        ctx.stroke();
      }
      for (let ly = springY; ly < topY + h - 4; ly += 14) {
        ctx.beginPath();
        ctx.moveTo(cx - hw + 6, ly);
        ctx.lineTo(cx + hw - 6, ly);
        ctx.stroke();
      }
    };

    // Flanking stacked arched niches + tall central iwan recess
    drawPointedArch(92, 82, 92, 160, '#cfc2af');
    drawPointedArch(92, 276, 92, 198, '#c5b7a3');
    drawPointedArch(420, 82, 92, 160, '#cfc2af');
    drawPointedArch(420, 276, 92, 198, '#c5b7a3');
    drawPointedArch(256, 74, 178, 404, '#8f8375');

    // Pietra-dura inlaid amber floral spandrel medallions above central arch
    ctx.fillStyle = '#b0643b';
    for (const mx of [174, 338]) {
      ctx.beginPath();
      ctx.arc(mx, 96, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d4f49';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    return this.finalize(key, canvas, 1, 1);
  }

  /**
   * Carved honey-sandstone ashlar + Indo-Saracenic scalloped molding & recessed arches
   * for Gateway of India, India Gate, and Charminar trim.
   */
  sandstoneArchFacade(baseHex = '#d99e6c', darkHex = '#9c623a'): THREE.CanvasTexture {
    const key = `sandstone_arch_${baseHex}_${darkHex}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Rich carved sandstone ashlar blocks with tonal warmth variation
    let s = 8821;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let row = 0; row < 16; row++) {
      const y = row * 32;
      const off = row % 2 === 0 ? 0 : 32;
      for (let x = -32; x < 544; x += 64) {
        const alpha = (rand() - 0.5) * 0.16;
        ctx.fillStyle = alpha > 0 ? `rgba(255,242,220,${alpha})` : `rgba(55,28,12,${-alpha})`;
        ctx.fillRect(x + off, y, 64, 32);
        ctx.strokeStyle = 'rgba(68, 36, 18, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + off, y, 64, 32);
      }
    }

    // Horizontal carved stone dentil cornice bands
    for (const cy of [46, 168, 340, 466]) {
      ctx.fillStyle = darkHex;
      ctx.fillRect(0, cy, 512, 10);
      ctx.fillStyle = 'rgba(255,242,218,0.28)';
      ctx.fillRect(0, cy - 3, 512, 3);
      for (let dx = 4; dx < 512; dx += 16) {
        ctx.fillStyle = 'rgba(58,28,12,0.45)';
        ctx.fillRect(dx, cy + 10, 8, 6);
      }
    }

    // Carved recessed decorative arch panels between cornices
    for (let i = 0; i < 4; i++) {
      const cx = 64 + i * 128;
      ctx.fillStyle = 'rgba(68, 36, 18, 0.32)';
      ctx.beginPath();
      ctx.moveTo(cx - 34, 330);
      ctx.lineTo(cx - 34, 232);
      ctx.quadraticCurveTo(cx - 34, 198, cx, 184);
      ctx.quadraticCurveTo(cx + 34, 198, cx + 34, 232);
      ctx.lineTo(cx + 34, 330);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6e4022';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Rosette medallion above each niche
      ctx.fillStyle = '#e8c488';
      ctx.beginPath();
      ctx.arc(cx, 120, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#734222';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    return this.finalize(key, canvas, 1, 1);
  }

  /**
   * Linear relief bump map for sculpted marble & sandstone ashlar masonry.
   */
  marbleTileBump(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
    const key = `marble_bump_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(256, 256);
    ctx.fillStyle = 'rgb(172,172,172)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgb(75,75,75)';
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = off; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
    return this.finalize(key, canvas, repeatX, repeatY, false);
  }

  /**
   * Crisp white ribbed marble panel grid for the curving Lotus Temple shells.
   */
  lotusPetalTex(): THREE.CanvasTexture {
    const key = 'lotus_petal_tex';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(256, 256);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#fcfaf5');
    g.addColorStop(0.65, '#f2ede2');
    g.addColorStop(1, '#dfd6c8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(135, 130, 122, 0.34)';
    ctx.lineWidth = 1.6;
    for (let y = 16; y < 256; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    for (let x = 32; x < 256; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    return this.finalize(key, canvas, 1, 1);
  }

  /**
   * Weathered carved ashlar stone seawall with mortar lines, jade waterline moss,
   * and dark wet tidal base (for harbor islands, quay embankments & bridge caissons).
   */
  ashlarSeawall(repeatX = 4, repeatY = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const key = `ashlar_seawall_${repeatX}_${repeatY}`;
    const bKey = `${key}_bump`;
    if (this.cache.has(key) && this.cache.has(bKey)) {
      return { map: this.cache.get(key)!, bumpMap: this.cache.get(bKey)! };
    }

    const [canvas, ctx] = this.createCanvas(512, 256);
    const [bCanvas, bCtx] = this.createCanvas(512, 256);
    ctx.fillStyle = '#7b7368';
    ctx.fillRect(0, 0, 512, 256);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, 0, 512, 256);

    const rows = 6;
    const rh = 256 / rows;
    let seed = 3141;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const offset = (r % 2) * 32;
      for (let x = -offset; x < 512; x += 64) {
        const bw = 58 + rnd() * 4;
        const tone = Math.round(108 + (rnd() - 0.5) * 40);
        const warm = Math.round((rnd() - 0.5) * 14);
        ctx.fillStyle = `rgb(${tone + warm}, ${tone}, ${tone - 10})`;
        ctx.fillRect(x + 2, y + 2, bw - 2, rh - 4);
        ctx.fillStyle = 'rgba(255,248,232,0.14)';
        ctx.fillRect(x + 2, y + 2, bw - 2, 4);
        ctx.fillStyle = 'rgba(22,18,14,0.22)';
        ctx.fillRect(x + 2, y + rh - 6, bw - 2, 4);

        const bVal = Math.round(150 + (rnd() - 0.5) * 70);
        bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        bCtx.fillRect(x + 3, y + 3, bw - 4, rh - 6);
      }
    }

    // Jade algae/moss patches & wet dark tidal gradient clinging to bottom edge!
    const wet = ctx.createLinearGradient(0, 120, 0, 256);
    wet.addColorStop(0, 'rgba(38, 76, 62, 0)');
    wet.addColorStop(0.55, 'rgba(32, 72, 58, 0.38)');
    wet.addColorStop(1, 'rgba(18, 34, 34, 0.72)');
    ctx.fillStyle = wet;
    ctx.fillRect(0, 120, 512, 136);

    for (let i = 0; i < 180; i++) {
      const mx = rnd() * 512;
      const my = 155 + rnd() * 98;
      ctx.fillStyle = `rgba(42, 92, 68, ${0.14 + rnd() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(mx, my, 4 + rnd() * 14, 3 + rnd() * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    return {
      map: this.finalize(key, canvas, repeatX, repeatY),
      bumpMap: this.finalize(bKey, bCanvas, repeatX, repeatY, false),
    };
  }

  /**
   * Painted riveted suspension-bridge steel with vertical weather patina & rivet rows.
   */
  rivetedSteel(baseHex = '#a62a1e', repeatX = 2, repeatY = 3): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const key = `riveted_steel_${baseHex}_${repeatX}_${repeatY}`;
    const bKey = `riveted_steel_bump_${repeatX}_${repeatY}`;
    if (this.cache.has(key) && this.cache.has(bKey)) {
      return { map: this.cache.get(key)!, bumpMap: this.cache.get(bKey)! };
    }

    const [canvas, ctx] = this.createCanvas(256, 256);
    const [bCanvas, bCtx] = this.createCanvas(256, 256);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 256, 256);

    // Steel plate seams
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = 'rgba(28, 8, 6, 0.34)';
      ctx.fillRect(0, y, 256, 2.5);
      ctx.fillStyle = 'rgba(255, 200, 170, 0.14)';
      ctx.fillRect(0, y + 2.5, 256, 2);
      bCtx.fillStyle = '#404040';
      bCtx.fillRect(0, y, 256, 3);
      // Rivet heads along each plate edge
      for (let x = 8; x < 256; x += 16) {
        ctx.fillStyle = 'rgba(255, 205, 180, 0.25)';
        ctx.beginPath(); ctx.arc(x, y + 8, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(28, 8, 6, 0.38)';
        ctx.beginPath(); ctx.arc(x, y + 9.2, 1.8, 0, Math.PI * 2); ctx.fill();
        bCtx.fillStyle = '#e5e5e5';
        bCtx.beginPath(); bCtx.arc(x, y + 8, 2.3, 0, Math.PI * 2); bCtx.fill();
      }
    }
    for (let x = 0; x < 256; x += 128) {
      ctx.fillStyle = 'rgba(28, 8, 6, 0.28)';
      ctx.fillRect(x, 0, 2.5, 256);
      bCtx.fillStyle = '#484848';
      bCtx.fillRect(x, 0, 3, 256);
    }
    // Subtle sun-fade & rain streaks
    for (let i = 0; i < 45; i++) {
      const sx = (i * 47) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 210, 180, 0.06)' : 'rgba(28, 10, 10, 0.09)';
      ctx.fillRect(sx, 0, 3 + (i % 6), 256);
    }

    return {
      map: this.finalize(key, canvas, repeatX, repeatY),
      bumpMap: this.finalize(bKey, bCanvas, repeatX, repeatY, false),
    };
  }

  /**
   * Weathered overlapping terracotta / slate rooftop shingle texture for aerial beauty.
   */
  roofTileMap(baseHex = '#9e4e38', repeatX = 2, repeatY = 2): THREE.CanvasTexture {
    const key = `roof_tile_${baseHex}_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = this.createCanvas(256, 256);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    let seed = 555;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    for (let r = 0; r < 16; r++) {
      const y = r * 16;
      const off = (r % 2) * 8;
      for (let x = -off; x < 256; x += 16) {
        const shade = rnd() > 0.5 ? `rgba(255,232,205,${0.05 + rnd() * 0.12})` : `rgba(22,10,8,${0.08 + rnd() * 0.16})`;
        ctx.fillStyle = shade;
        ctx.fillRect(x, y, 15, 14);
        ctx.fillStyle = 'rgba(22,10,8,0.28)';
        ctx.fillRect(x, y + 14, 16, 2);
      }
    }
    return this.finalize(key, canvas, repeatX, repeatY);
  }

  /**
   * Crisp painterly botanical leaf-cluster cutout texture (alphaTest: 0.42) for lush organic trees!
   */
  leafClusterMap(): THREE.CanvasTexture {
    const key = 'botanical_leaf_cluster';
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = this.createCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    let seed = 888;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    // Paint overlapping botanical leaves radiating outward from center twig
    for (let i = 0; i < 64; i++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.pow(rnd(), 0.72) * 90;
      const lx = 128 + Math.cos(ang) * dist;
      const ly = 128 + Math.sin(ang) * dist;
      const len = 18 + rnd() * 24;
      const wid = 10 + rnd() * 11;
      const bright = Math.round(145 + (1 - dist / 95) * 65 + (rnd() - 0.5) * 45);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + (rnd() - 0.5) * 0.8);
      ctx.fillStyle = `rgb(${Math.round(bright * 0.72)}, ${Math.min(255, bright)}, ${Math.round(bright * 0.62)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(32, 62, 28, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-len * 0.8, 0);
      ctx.lineTo(len * 0.8, 0);
      ctx.stroke();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.cache.set(key, tex);
    return tex;
  }

  /**
   * Painterly coastal hillside turf/rock texture blended with vertex colors so hills look rich & natural.
   */
  coastalTerrainMap(repeatX = 10, repeatY = 10): THREE.CanvasTexture {
    const key = `coastal_terrain_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#c8c8b8';
    ctx.fillRect(0, 0, 512, 512);
    let seed = 7070;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    for (let i = 0; i < 420; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const rx = 12 + rnd() * 34;
      const ry = 8 + rnd() * 22;
      const shade = i % 3 === 0 ? 'rgba(255,250,235,0.16)' : i % 3 === 1 ? 'rgba(72,96,68,0.18)' : 'rgba(130,118,98,0.15)';
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          if (x + ox < -60 || x + ox > 572 || y + oy < -60 || y + oy > 572) continue;
          ctx.fillStyle = shade;
          ctx.beginPath();
          ctx.ellipse(x + ox, y + oy, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Fine grass & limestone grain speckle
    for (let i = 0; i < 2800; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42,60,38,0.14)' : 'rgba(255,252,240,0.16)';
      ctx.fillRect(x, y, 2, 3);
    }
    return this.finalize(key, canvas, repeatX, repeatY);
  }

  dispose(): void {
    for (const tex of this.cache.values()) {
      tex.dispose();
    }
    this.cache.clear();
  }
}
