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
  ): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
    const key = `facade_${wallHex}_${cols}_${rows}_${seed}`;
    const emKey = `${key}_em`;
    if (this.cache.has(key) && this.cache.has(emKey)) {
      return { map: this.cache.get(key)!, emissiveMap: this.cache.get(emKey)! };
    }

    const [canvas, ctx] = this.createCanvas(512, 512);
    const [emCanvas, emCtx] = this.createCanvas(512, 512);

    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 512, 512);
    emCtx.fillStyle = '#000000';
    emCtx.fillRect(0, 0, 512, 512);

    const padX = 28;
    const padY = 24;
    const cellW = (512 - padX * 2) / cols;
    const cellH = (512 - padY * 2) / rows;

    // Horizontal architectural cornices
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let r = 0; r <= rows; r++) {
      ctx.fillRect(0, padY + r * cellH - 2, 512, 3);
    }

    let s = seed * 1337 + 17;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = padX + c * cellW + cellW * 0.18;
        const wy = padY + r * cellH + cellH * 0.2;
        const ww = cellW * 0.64;
        const wh = cellH * 0.62;

        const isLit = rand() > 0.42;

        // Window frame recess
        ctx.fillStyle = 'rgba(30, 35, 45, 0.28)';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

        if (isLit) {
          ctx.fillStyle = litColor;
          ctx.fillRect(wx, wy, ww, wh);
          emCtx.fillStyle = litColor;
          emCtx.fillRect(wx, wy, ww, wh);
        } else {
          ctx.fillStyle = '#253d52';
          ctx.fillRect(wx, wy, ww, wh);
          // Sky reflection gradient on unlit glass
          ctx.fillStyle = 'rgba(130, 190, 225, 0.28)';
          ctx.fillRect(wx, wy, ww, wh * 0.45);
        }
      }
    }

    return {
      map: this.finalize(key, canvas, 1, 1),
      emissiveMap: this.finalize(emKey, emCanvas, 1, 1),
    };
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

  dispose(): void {
    for (const tex of this.cache.values()) {
      tex.dispose();
    }
    this.cache.clear();
  }
}
