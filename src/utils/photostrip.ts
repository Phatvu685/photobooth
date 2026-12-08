import type { CapturedPhoto, FrameSlotRect, FrameTemplate, StylePreset } from '../types/studio';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.quadraticCurveTo(cx, cy, cx + size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + size);
  ctx.quadraticCurveTo(cx, cy, cx - size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - size);
  ctx.fill();
  ctx.restore();
}

function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size, -size * 0.45, -size * 0.55, -size * 1.15, 0, -size * 0.45);
  ctx.bezierCurveTo(size * 0.55, -size * 1.15, size, -size * 0.45, 0, size * 0.35);
  ctx.fill();
  ctx.restore();
}

function drawCuteBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  innerColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  // Left loop
  ctx.beginPath();
  ctx.ellipse(-15, 0, 14, 8, -0.22, 0, Math.PI * 2);
  ctx.fill();
  // Right loop
  ctx.beginPath();
  ctx.ellipse(15, 0, 14, 8, 0.22, 0, Math.PI * 2);
  ctx.fill();
  // Tails
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.quadraticCurveTo(-10, 14, -15, 19);
  ctx.moveTo(4, 4);
  ctx.quadraticCurveTo(10, 14, 15, 19);
  ctx.stroke();
  // Center knot
  ctx.fillStyle = innerColor;
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFluffyCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(-20, 4, 14, 0, Math.PI * 2);
  ctx.arc(-4, -4, 18, 0, Math.PI * 2);
  ctx.arc(16, 0, 15, 0, Math.PI * 2);
  ctx.arc(28, 6, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrescentMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  bgColor: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.arc(cx + r * 0.42, cy - r * 0.22, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export async function renderPhotostripDataUrl(options: {
  photos: CapturedPhoto[];
  template: FrameTemplate;
  style: StylePreset;
  customCaption?: string;
}): Promise<string> {
  const { photos, template, style, customCaption } = options;
  const cuts = template.cuts;

  // Image-backed Frame Mode (supports BOTH processed transparent PNG overlays AND opaque JPG/PNG frames!)
  const activeFrameUrl = template.processedImageUrl || template.frameImageUrl;
  if (activeFrameUrl) {
    try {
      const frameImg = await loadImage(activeFrameUrl);
      const isLandscape = frameImg.width > frameImg.height * 1.05;
      // Export at Ultra-HD 4K print quality (2160px portrait / 2880px landscape)
      const width = isLandscape ? 2880 : 2160;
      const height = Math.round((frameImg.height / frameImg.width) * width);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Detect whether frameImg actually has transparent cutout windows in its interior
      let hasTransparentWindows = false;
      try {
        const probeW = 80;
        const probeH = Math.max(20, Math.round((frameImg.height / frameImg.width) * probeW));
        const probe = document.createElement('canvas');
        probe.width = probeW;
        probe.height = probeH;
        const pctx = probe.getContext('2d');
        if (pctx) {
          pctx.drawImage(frameImg, 0, 0, probeW, probeH);
          const data = pctx.getImageData(0, 0, probeW, probeH).data;
          let transparentCount = 0;
          const total = probeW * probeH;
          for (let i = 3; i < data.length; i += 4) {
            if (data[i] < 200) transparentCount++;
          }
          // Check for transparent pixels (even small irregular/circular/heart cutouts >= 1.5% total area)
          hasTransparentWindows = transparentCount / total >= 0.015;
        }
      } catch {
        hasTransparentWindows = false;
      }

      // Compute smart normalized slots based on frame orientation & cut count
      const computeSmartSlots = (): FrameSlotRect[] => {
        if (isLandscape) {
          if (cuts === 4) {
            // 2x2 grid for landscape 4:3 / 16:9 frames
            const mx = 0.07;
            const my = 0.08;
            const bottom = 0.14;
            const gx = 0.03;
            const gy = 0.035;
            const sw = (1 - mx * 2 - gx) / 2;
            const sh = (1 - my - bottom - gy) / 2;
            return [
              { x: mx, y: my, w: sw, h: sh },
              { x: mx + sw + gx, y: my, w: sw, h: sh },
              { x: mx, y: my + sh + gy, w: sw, h: sh },
              { x: mx + sw + gx, y: my + sh + gy, w: sw, h: sh },
            ];
          }
          if (cuts === 3) {
            // 1x3 horizontal row
            const mx = 0.05;
            const gx = 0.025;
            const sw = (1 - mx * 2 - gx * 2) / 3;
            return [0, 1, 2].map((i) => ({
              x: mx + i * (sw + gx),
              y: 0.12,
              w: sw,
              h: 0.70,
            }));
          }
          if (cuts === 2) {
            // 1x2 side-by-side duo
            const mx = 0.06;
            const gx = 0.035;
            const sw = (1 - mx * 2 - gx) / 2;
            return [
              { x: mx, y: 0.11, w: sw, h: 0.72 },
              { x: mx + sw + gx, y: 0.11, w: sw, h: 0.72 },
            ];
          }
          return [{ x: 0.08, y: 0.09, w: 0.84, h: 0.76 }];
        }

        // Portrait vertical stack
        const marginX = 0.1;
        const top = 0.075;
        const bottom = 0.11;
        const gap = 0.018;
        const usableH = 1 - top - bottom - gap * (cuts - 1);
        const h = usableH / cuts;
        return Array.from({ length: cuts }).map((_, i) => ({
          x: marginX,
          y: top + i * (h + gap),
          w: 1 - marginX * 2,
          h,
        }));
      };

      const rawSlots =
        template.slots && template.slots.length > 0 ? template.slots : computeSmartSlots();
      const slots = [...rawSlots].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

      const drawPhotosIntoSlots = async (withRoundedBorder: boolean) => {
        for (let i = 0; i < slots.length; i++) {
          const slot = slots[i];
          const sx = Math.round(slot.x * width);
          const sy = Math.round(slot.y * height);
          const sw = Math.round(slot.w * width);
          const sh = Math.round(slot.h * height);
          const rotRad = ((slot.rotation || 0) * Math.PI) / 180;
          const photo = photos.length > 0 ? photos[i % photos.length] : undefined;
          const radius = withRoundedBorder ? 14 : 0;

          const centerX = sx + sw / 2;
          const centerY = sy + sh / 2;
          ctx.save();
          // Rotate around the center of the photo slot
          ctx.translate(centerX, centerY);
          if (rotRad !== 0) ctx.rotate(rotRad);

          const rx = -sw / 2;
          const ry = -sh / 2;

          ctx.save();
          ctx.beginPath();
          if (slot.points && slot.points.length >= 3) {
            slot.points.forEach((pt, idx) => {
              const px = pt.x * width - centerX;
              const py = pt.y * height - centerY;
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.closePath();
          } else if (radius > 0) {
            ctx.roundRect(rx, ry, sw, sh, radius);
          } else {
            ctx.rect(rx, ry, sw, sh);
          }
          ctx.clip();

          if (photo) {
            try {
              const img = await loadImage(photo.dataUrl);
              ctx.filter = style.cssFilter;
              const imgRatio = img.width / img.height;
              const slotRatio = sw / sh;
              let drawW = sw;
              let drawH = sh;
              let offsetX = rx;
              let offsetY = ry;

              if (imgRatio > slotRatio) {
                drawW = sh * imgRatio;
                offsetX = rx - (drawW - sw) / 2;
              } else {
                drawH = sw / imgRatio;
                offsetY = ry - (drawH - sh) / 2;
              }
              ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
              ctx.filter = 'none';
            } catch {
              ctx.fillStyle = '#EFEAFF';
              ctx.fillRect(rx, ry, sw, sh);
            }
          } else {
            ctx.fillStyle = '#F3EEFC';
            ctx.fillRect(rx, ry, sw, sh);
          }
          ctx.restore();

          if (withRoundedBorder) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.roundRect(rx, ry, sw, sh, radius);
            ctx.stroke();
          }
          ctx.restore();
        }
      };

      if (hasTransparentWindows) {
        // Transparent PNG overlay: photos underneath -> frame artwork on top
        ctx.fillStyle = template.bgColor || '#FAF7FF';
        ctx.fillRect(0, 0, width, height);
        await drawPhotosIntoSlots(false);
        ctx.drawImage(frameImg, 0, 0, width, height);
      } else {
        // Opaque JPG/PNG frame: frame image as backdrop -> crisp rounded photos on top
        ctx.drawImage(frameImg, 0, 0, width, height);
        await drawPhotosIntoSlots(true);
      }

      // Optional subtle caption in bottom margin
      const caption = (customCaption && customCaption.trim()) || '';
      if (caption) {
        ctx.fillStyle = template.textColor;
        ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(caption, width / 2, height - 28);
      }

      return canvas.toDataURL('image/png');
    } catch {
      // Fall through to procedural renderer if image fails to load
    }
  }

  const isEditorial = template.decorType === 'editorial';
  const width = 580;
  const padX = isEditorial ? 56 : 38;
  const padTop = 58;
  const gap = 20;
  const footerHeight = 132;
  const slotWidth = width - padX * 2;
  const slotHeight = cuts === 2 ? 360 : cuts === 3 ? 286 : 238;
  const height = padTop + cuts * slotHeight + (cuts - 1) * gap + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Designer Frame Background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  if (isEditorial) {
    bgGrad.addColorStop(0, '#1B1629');
    bgGrad.addColorStop(0.5, '#231C36');
    bgGrad.addColorStop(1, '#171224');
  } else if (template.decorType === 'heart') {
    bgGrad.addColorStop(0, '#FFF5F9');
    bgGrad.addColorStop(0.5, '#FFF0F6');
    bgGrad.addColorStop(1, '#FDE9F3');
  } else if (template.decorType === 'ribbon') {
    bgGrad.addColorStop(0, '#F6F1FF');
    bgGrad.addColorStop(0.5, '#FDF7FC');
    bgGrad.addColorStop(1, '#FFF1F7');
  } else if (template.decorType === 'minimal') {
    bgGrad.addColorStop(0, '#FEFDFB');
    bgGrad.addColorStop(1, '#F8F3EC');
  } else {
    bgGrad.addColorStop(0, '#F5F0FF');
    bgGrad.addColorStop(0.55, '#FAF7FF');
    bgGrad.addColorStop(1, '#FFF2F8');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle pastel polka-dot / stardust pattern on cute frames
  if (template.decorType === 'sparkle' || template.decorType === 'ribbon' || template.decorType === 'heart') {
    ctx.save();
    ctx.fillStyle = template.accentColor;
    ctx.globalAlpha = 0.09;
    for (let y = 24; y < height; y += 36) {
      for (let x = 24; x < width; x += 36) {
        ctx.beginPath();
        ctx.arc(x + ((y / 36) % 2) * 18, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Frame-Specific Luxury Borders & Top Motifs
  if (isEditorial) {
    // 35mm Cinema Film Sprocket Holes on left & right margins
    ctx.fillStyle = '#3A3154';
    for (let y = 34; y < height - 34; y += 36) {
      ctx.beginPath();
      ctx.roundRect(14, y, 22, 16, 4);
      ctx.roundRect(width - 36, y, 22, 16, 4);
      ctx.fill();
    }
    // Top editorial header label
    ctx.fillStyle = '#C5B6FA';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦  LUMIBOOTH 35MM  •  EDITORIAL EDITION  ✦', width / 2, 34);
  } else if (template.decorType === 'minimal') {
    // Double champagne-gold hairline frame
    ctx.strokeStyle = '#DFD2C0';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, width - 28, height - 28);
    ctx.strokeStyle = '#EDE3D5';
    ctx.lineWidth = 1;
    ctx.strokeRect(21, 21, width - 42, height - 42);
    ctx.fillStyle = '#9E8770';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LUMIBOOTH  •  ATELIER COLLECTION', width / 2, 40);
  } else {
    // Rounded luxury pastel outer border
    ctx.strokeStyle = template.borderColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 12, width - 24, height - 24, 24);
    ctx.stroke();

    if (template.decorType === 'heart' || template.decorType === 'ribbon') {
      drawCuteBow(ctx, width / 2, 30, template.accentColor, '#FFFFFF');
      drawMiniHeart(ctx, 48, 32, 8, template.accentColor);
      drawMiniHeart(ctx, width - 48, 32, 8, template.accentColor);
    } else {
      drawCrescentMoon(ctx, 48, 32, 10, template.accentColor, template.bgColor);
      drawSparkle(ctx, 64, 24, 6, '#F08BB8');
      drawSparkle(ctx, width - 48, 32, 10, template.accentColor);
      ctx.fillStyle = template.accentColor;
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦  LUMIBOOTH STUDIO  ✦', width / 2, 36);
    }
  }

  // 3. Draw Photo Slots
  for (let i = 0; i < cuts; i++) {
    const y = padTop + i * (slotHeight + gap);
    const photo = photos[i];

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX, y, slotWidth, slotHeight, isEditorial ? 8 : 18);
    ctx.clip();

    if (photo) {
      try {
        const img = await loadImage(photo.dataUrl);
        ctx.filter = style.cssFilter;
        const imgRatio = img.width / img.height;
        const slotRatio = slotWidth / slotHeight;
        let drawW = slotWidth;
        let drawH = slotHeight;
        let offsetX = padX;
        let offsetY = y;

        if (imgRatio > slotRatio) {
          drawW = slotHeight * imgRatio;
          offsetX = padX - (drawW - slotWidth) / 2;
        } else {
          drawH = slotWidth / imgRatio;
          offsetY = y - (drawH - slotHeight) / 2;
        }
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        ctx.filter = 'none';
      } catch {
        ctx.fillStyle = '#EAE4FA';
        ctx.fillRect(padX, y, slotWidth, slotHeight);
      }
    } else {
      ctx.fillStyle = isEditorial ? '#2A243D' : '#F0EBFC';
      ctx.fillRect(padX, y, slotWidth, slotHeight);
      ctx.fillStyle = template.accentColor;
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Khung #${i + 1}`, padX + slotWidth / 2, y + slotHeight / 2 + 6);
    }
    ctx.restore();

    // Inner photo border
    ctx.strokeStyle = isEditorial ? 'rgba(197, 182, 250, 0.35)' : '#FFFFFF';
    ctx.lineWidth = isEditorial ? 2 : 3.5;
    ctx.beginPath();
    ctx.roundRect(padX, y, slotWidth, slotHeight, isEditorial ? 8 : 18);
    ctx.stroke();

    // Editorial frame number stamp
    if (isEditorial) {
      ctx.fillStyle = 'rgba(197, 182, 250, 0.72)';
      ctx.font = '700 11px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`0${i + 1}A`, padX + slotWidth - 10, y + slotHeight - 10);
    }
  }

  // 4. Designer Footer Branding & Cute Accents
  const footerStart = padTop + cuts * slotHeight + (cuts - 1) * gap;
  const caption = (customCaption && customCaption.trim()) || template.subtitle;
  const dateStr = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  if (template.decorType === 'ribbon') {
    drawFluffyCloud(ctx, 84, height - 30, 0.9, 'rgba(255,255,255,0.82)');
    drawFluffyCloud(ctx, width - 92, height - 28, 0.85, 'rgba(255,255,255,0.82)');
  }

  ctx.fillStyle = template.textColor;
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(caption, width / 2, footerStart + 52);

  ctx.fillStyle = template.accentColor;
  ctx.font = '600 12.5px "Be Vietnam Pro", sans-serif';
  ctx.fillText(
    `LUMIBOOTH STUDIO  •  ${style.name.toUpperCase()}  •  ${dateStr}`,
    width / 2,
    footerStart + 82
  );

  if (template.decorType === 'heart') {
    drawMiniHeart(ctx, width / 2 - 22, footerStart + 106, 6, '#F48BB8');
    drawSparkle(ctx, width / 2, footerStart + 105, 7, template.accentColor);
    drawMiniHeart(ctx, width / 2 + 22, footerStart + 106, 6, '#F48BB8');
  } else {
    drawSparkle(ctx, width / 2 - 24, footerStart + 105, 5, '#F08BB8');
    drawSparkle(ctx, width / 2, footerStart + 105, 8, template.accentColor);
    drawSparkle(ctx, width / 2 + 24, footerStart + 105, 5, '#F08BB8');
  }

  return canvas.toDataURL('image/png');
}

export function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
