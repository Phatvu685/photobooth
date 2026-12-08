import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Eraser,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Heart,
  Layers,
  Minus,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Palette,
  Pencil,
  PenTool,
  Pipette,
  PlusSquare,
  Redo2,
  RotateCw,
  Save,
  ScanSearch,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CapturedPhoto,
  FrameSlotRect,
  FrameTemplate,
  PhotostripLayout,
  StylePreset,
} from '../types/studio';
import {
  autoDetectPhotoSlots,
  magicWandSelectSlot,
  processFrameTransparency,
  type CutoutMode,
} from '../utils/frameVision';
import {
  bakeColorAdjustments,
  buildCssFilter,
  DEFAULT_ADJUSTMENTS,
  magicEraseColorAt,
  stampTextOnFrame,
  transformFrameImage,
  type ColorAdjustments,
} from '../utils/canvasPhotoshop';
import { renderPhotostripDataUrl } from '../utils/photostrip';

type EditorTool =
  | 'select'
  | 'bend'
  | 'wand'
  | 'draw'
  | 'brush'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'shape'
  | 'sticker'
  | 'eraser'
  | 'restore'
  | 'magic-eraser'
  | 'text';

type PaintShapeKind =
  | 'rect'
  | 'round-rect'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'heart'
  | 'arrow'
  | 'cloud';

type PaintStickerKind = 'heart' | 'star' | 'sparkle' | 'flower' | 'bow';

interface CustomStickerItem {
  id: string;
  name: string;
  dataUrl: string;
}

const CUSTOM_STICKERS_KEY = 'lumibooth_custom_stickers';

const PAINT_PALETTE = [
  '#EC65A9',
  '#F9B8D6',
  '#FFF0F7',
  '#FFFFFF',
  '#431C5D',
  '#8B72E8',
  '#7DD3FC',
  '#86EFAC',
  '#FDE047',
  '#FB923C',
  '#F43F5E',
  '#1F2937',
];

function hexToRgba(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

interface HistorySnapshot {
  slots: FrameSlotRect[];
  workingImageUrl: string;
}

interface TemplateEditorProps {
  editingTemplate?: FrameTemplate | null;
  samplePhotos: CapturedPhoto[];
  activeStyle: StylePreset;
  onSaveTemplate: (template: FrameTemplate) => void;
  onCancel: () => void;
}

export const TemplateEditor: React.FC<TemplateEditorProps> = ({
  editingTemplate,
  samplePhotos,
  activeStyle,
  onSaveTemplate,
  onCancel,
}) => {
  // Metadata
  const [name, setName] = useState(editingTemplate?.name || '');
  const [subtitle, setSubtitle] = useState(editingTemplate?.subtitle || '');
  const [badge, setBadge] = useState(editingTemplate?.badge || 'Custom');
  const [layout, setLayout] = useState<PhotostripLayout>(editingTemplate?.layout || 'custom');
  const [ratioLabel, setRatioLabel] = useState(editingTemplate?.aspectRatioLabel || '9:16');
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({
    w: editingTemplate?.canvasWidth || 720,
    h: editingTemplate?.canvasHeight || 1280,
  });

  // Original (untouched backup for Restore brush) & Working Image (editable PNG)
  const initialImg =
    editingTemplate?.processedImageUrl ||
    editingTemplate?.frameImageUrl ||
    editingTemplate?.originalImageUrl ||
    '';
  const [originalImageUrl, setOriginalImageUrl] = useState<string>(
    editingTemplate?.originalImageUrl || initialImg
  );
  const [workingImageUrl, setWorkingImageUrl] = useState<string>(initialImg);
  const [hasNativeAlphaHoles, setHasNativeAlphaHoles] = useState<boolean>(
    Boolean(editingTemplate?.processedStatus === 'processed')
  );
  const [viewMode, setViewMode] = useState<'working' | 'original'>('working');

  // Slots & Selection
  const [slots, setSlots] = useState<FrameSlotRect[]>(editingTemplate?.slots || []);
  const [selectedIdx, setSelectedIdx] = useState<number>(
    editingTemplate?.slots && editingTemplate.slots.length > 0 ? 0 : -1
  );

  // Photoshop / Paint tools state
  const [paintColor, setPaintColor] = useState<string>('#EC65A9');
  const [paintOpacity, setPaintOpacity] = useState<number>(100);
  const [shapeKind, setShapeKind] = useState<PaintShapeKind>('rect');
  const [shapeFilled, setShapeFilled] = useState<boolean>(false);
  const [stickerKind, setStickerKind] = useState<PaintStickerKind>('heart');
  const [customStickers, setCustomStickers] = useState<CustomStickerItem[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_STICKERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CustomStickerItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [selectedCustomStickerId, setSelectedCustomStickerId] = useState<string | null>(null);
  const stickerUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(customStickers));
    } catch {
      // ignore storage quota errors
    }
  }, [customStickers]);

  const handleUploadCustomStickers = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl) return;
        const item: CustomStickerItem = {
          id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 18) || 'Sticker',
          dataUrl,
        };
        setCustomStickers((prev) => [item, ...prev].slice(0, 24));
        setSelectedCustomStickerId(item.id);
        setStatusBanner({
          type: 'success',
          text: `Đã thêm hình dán "${item.name}" — bấm lên khung ảnh để dán ngay!`,
        });
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleDeleteCustomSticker = (id: string) => {
    setCustomStickers((prev) => prev.filter((s) => s.id !== id));
    if (selectedCustomStickerId === id) {
      setSelectedCustomStickerId(null);
    }
  };

  // History (Undo / Redo)
  const [history, setHistory] = useState<HistorySnapshot[]>(
    initialImg ? [{ slots: editingTemplate?.slots || [], workingImageUrl: initialImg }] : []
  );
  const [historyIdx, setHistoryIdx] = useState<number>(initialImg ? 0 : -1);

  // Tools & Photoshop Settings
  const [tool, setTool] = useState<EditorTool>('select');
  const [inspectorTab, setInspectorTab] = useState<'slots' | 'photoshop'>('slots');
  const [cutoutMode, setCutoutMode] = useState<CutoutMode>(
    editingTemplate?.processedStatus === 'processed' ? 'native-alpha' : 'chroma-neutral'
  );
  const [tolerance, setTolerance] = useState<number>(22);
  const [featherPx, setFeatherPx] = useState<number>(1);
  const [brushSize, setBrushSize] = useState<number>(28);
  const [adjustments, setAdjustments] = useState<ColorAdjustments>(DEFAULT_ADJUSTMENTS);
  const [stampText, setStampText] = useState<string>('LumiBooth ♥');
  const [stampColor, setStampColor] = useState<string>('#DB5492');
  const [stampSizePct, setStampSizePct] = useState<number>(6);

  const [zoom, setZoom] = useState<number>(100);
  const [busy, setBusy] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'info' | 'warning' | 'success';
    text: string;
  } | null>(
    editingTemplate
      ? {
          type: 'info',
          text: `Đang chỉnh sửa khung "${editingTemplate.name}" (${editingTemplate.slots?.length || editingTemplate.cuts} vùng ảnh). Bạn có thể sửa vùng ảnh hoặc dùng bộ công cụ Photoshop.`,
        }
      : null
  );

  // Draw-box draft & Preview
  const [drawDraft, setDrawDraft] = useState<FrameSlotRect | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);

  // Live offscreen brush canvas for real-time Eraser / Restore painting
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const origImgCacheRef = useRef<HTMLImageElement | null>(null);

  // Read natural dimensions when editing an existing template without saved canvasWidth
  useEffect(() => {
    if (!initialImg) return;
    const img = new Image();
    img.onload = () => {
      setCanvasSize({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
      origImgCacheRef.current = img;
    };
    img.src = originalImageUrl || initialImg;
  }, [initialImg, originalImageUrl]);

  const pushHistory = (nextSlots: FrameSlotRect[], nextWorking: string) => {
    const normalized = nextSlots.map((s, i) => ({
      ...s,
      id: s.id || `slot-${Date.now()}-${i + 1}`,
      order: i + 1,
    }));
    const trimmed = history.slice(0, historyIdx + 1);
    const updated = [...trimmed, { slots: normalized, workingImageUrl: nextWorking }].slice(-30);
    setHistory(updated);
    setHistoryIdx(updated.length - 1);
    setSlots(normalized);
    setWorkingImageUrl(nextWorking);
  };

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx >= 0 && historyIdx < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    const prev = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    setSlots(prev.slots);
    setWorkingImageUrl(prev.workingImageUrl);
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const next = history[historyIdx + 1];
    setHistoryIdx(historyIdx + 1);
    setSlots(next.slots);
    setWorkingImageUrl(next.workingImageUrl);
  };

  // 1. Upload Template JPG/PNG -> Auto-analyze immediately
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      setOriginalImageUrl(dataUrl);
      setWorkingImageUrl(dataUrl);
      setAdjustments(DEFAULT_ADJUSTMENTS);
      setViewMode('working');
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Template mới';
      if (!name.trim()) setName(cleanName);
      if (!subtitle.trim()) setSubtitle(cleanName);

      await runAutoDetect(dataUrl, tolerance);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // 2. Auto Detect Photo Slots
  const runAutoDetect = async (imgUrl = workingImageUrl || originalImageUrl, tol = tolerance) => {
    if (!imgUrl) return;
    setBusy(true);
    try {
      const res = await autoDetectPhotoSlots(imgUrl, { tolerance: tol });
      setCanvasSize({ w: res.canvasWidth, h: res.canvasHeight });
      setRatioLabel(res.ratioLabel);
      setLayout(res.suggestedLayout);
      const nativeAlphaDetected = res.hasExistingTransparency && res.slots.length > 0;
      setHasNativeAlphaHoles(nativeAlphaDetected);
      setCutoutMode(nativeAlphaDetected ? 'native-alpha' : 'chroma-neutral');
      pushHistory(res.slots, imgUrl);
      setSelectedIdx(res.slots.length > 0 ? 0 : -1);

      if (res.slots.length === 0) {
        const isBlankFile = res.hasExistingTransparency && res.canvasWidth <= 320 && res.canvasHeight <= 180;
        setStatusBanner({
          type: 'warning',
          text: isBlankFile
            ? `File ảnh bạn vừa chọn đang bị trống/trong suốt hoàn toàn (${res.canvasWidth}×${res.canvasHeight}px). Vui lòng chọn lại file khung ảnh JPG/PNG thực tế!`
            : `Chưa tự phát hiện được ô ảnh (${res.ratioLabel}). Dùng "Magic Wand", "Vẽ ô" hoặc "Cục tẩy Photoshop" để tự chỉnh ngay!`,
        });
        setTool('wand');
      } else if (nativeAlphaDetected) {
        setStatusBanner({
          type: 'success',
          text: `Đã tự nhận ${res.slots.length} vùng trong suốt (${res.ratioLabel} • ${res.canvasWidth}×${res.canvasHeight}px).`,
        });
      } else {
        setStatusBanner({
          type: res.suspectedCount > 0 ? 'warning' : 'success',
          text: `Đã phát hiện ${res.slots.length} vùng ảnh (${res.ratioLabel} • ${res.canvasWidth}×${res.canvasHeight}px). Kiểm tra hoặc chỉnh sửa thêm trước khi lưu.`,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  // 3. Remove Selected Areas -> Create Transparent PNG
  const handleRemoveSelectedAreas = async () => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl || slots.length === 0) return;
    setBusy(true);
    try {
      const pngUrl = await processFrameTransparency(srcUrl, slots, {
        tolerance,
        featherPx,
        cutoutMode,
      });
      setHasNativeAlphaHoles(true);
      setCutoutMode('native-alpha');
      pushHistory(slots, pngUrl);
      setViewMode('working');
      setStatusBanner({
        type: 'success',
        text: `Đã đục trong suốt ${slots.length} vùng ảnh thành PNG Alpha (file gốc vẫn được bảo toàn).`,
      });
    } finally {
      setBusy(false);
    }
  };

  // Photoshop: Transform Image (Rotate 90 / Flip H / Flip V)
  const handleTransform = async (action: 'rotate90' | 'flipH' | 'flipV') => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl) return;
    setBusy(true);
    try {
      const res = await transformFrameImage(srcUrl, action);
      setCanvasSize({ w: res.width, h: res.height });
      pushHistory(slots, res.dataUrl);
      setStatusBanner({
        type: 'info',
        text:
          action === 'rotate90'
            ? 'Đã xoay khung ảnh 90°.'
            : action === 'flipH'
            ? 'Đã lật ngang khung ảnh.'
            : 'Đã lật dọc khung ảnh.',
      });
    } finally {
      setBusy(false);
    }
  };

  // Photoshop: Bake Color Adjustments into PNG
  const handleApplyColorAdjustments = async () => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl) return;
    setBusy(true);
    try {
      const baked = await bakeColorAdjustments(srcUrl, adjustments);
      setAdjustments(DEFAULT_ADJUSTMENTS);
      pushHistory(slots, baked);
      setStatusBanner({
        type: 'success',
        text: 'Đã áp dụng chỉnh màu Photoshop vào khung ảnh!',
      });
    } finally {
      setBusy(false);
    }
  };

  // Helper: Load current working image onto offscreen paint canvas for Brush / Eraser / Restore
  const beginBrushStroke = async (e: React.PointerEvent, mode: 'eraser' | 'restore' | 'brush') => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl || !canvasBoxRef.current) return;
    e.preventDefault();

    const boxRect = canvasBoxRef.current.getBoundingClientRect();
    const img = new Image();
    img.src = srcUrl;
    await new Promise<void>((res) => {
      img.onload = () => res();
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    let pCanvas = paintCanvasRef.current;
    if (!pCanvas) {
      pCanvas = document.createElement('canvas');
      paintCanvasRef.current = pCanvas;
    }
    pCanvas.width = w;
    pCanvas.height = h;
    const ctx = pCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    // Ensure original backup image is loaded for Restore brush
    let origImg = origImgCacheRef.current;
    if (mode === 'restore' && (!origImg || origImg.src !== originalImageUrl)) {
      origImg = new Image();
      origImg.src = originalImageUrl;
      await new Promise<void>((res) => {
        origImg!.onload = () => res();
      });
      origImgCacheRef.current = origImg;
    }

    const radiusPx = Math.max(2, Math.round((brushSize / boxRect.width) * w * 0.5));
    let lastPt: { x: number; y: number } | null = null;

    const paintDot = (clientX: number, clientY: number) => {
      const nx = (clientX - boxRect.left) / boxRect.width;
      const ny = (clientY - boxRect.top) / boxRect.height;
      const px = nx * w;
      const py = ny * h;

      if (mode === 'eraser') {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = radiusPx * 2;
        ctx.beginPath();
        if (lastPt) {
          ctx.moveTo(lastPt.x, lastPt.y);
          ctx.lineTo(px, py);
          ctx.stroke();
        } else {
          ctx.arc(px, py, radiusPx, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (mode === 'brush') {
        ctx.save();
        ctx.globalAlpha = Math.max(0.05, Math.min(1, paintOpacity / 100));
        ctx.strokeStyle = paintColor;
        ctx.fillStyle = paintColor;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = radiusPx * 2;
        ctx.beginPath();
        if (lastPt) {
          ctx.moveTo(lastPt.x, lastPt.y);
          ctx.lineTo(px, py);
          ctx.stroke();
        } else {
          ctx.arc(px, py, radiusPx, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (origImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, radiusPx, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(origImg, 0, 0, w, h);
        ctx.restore();
      }
      lastPt = { x: px, y: py };
      setWorkingImageUrl(pCanvas!.toDataURL('image/png'));
    };

    paintDot(e.clientX, e.clientY);

    const onMove = (ev: PointerEvent) => paintDot(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const finalUrl = pCanvas!.toDataURL('image/png');
      if (mode === 'eraser') setHasNativeAlphaHoles(true);
      pushHistory(slots, finalUrl);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Helpers for Free-Bend Polygon Border Editing ("Bẻ viền theo ý muốn")
  const ensureSlotPoints = (slot: FrameSlotRect): { x: number; y: number }[] => {
    if (slot.points && slot.points.length >= 3) return slot.points;
    const x1 = slot.x;
    const y1 = slot.y;
    const x2 = slot.x + slot.w;
    const y2 = slot.y + slot.h;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    // Start with 8 points (4 corners + 4 midpoints) so user can immediately bend arches/peaks!
    return [
      { x: x1, y: y1 },
      { x: mx, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: my },
      { x: x2, y: y2 },
      { x: mx, y: y2 },
      { x: x1, y: y2 },
      { x: x1, y: my },
    ];
  };

  const syncSlotBoundsFromPoints = (
    slot: FrameSlotRect,
    pts: { x: number; y: number }[]
  ): FrameSlotRect => {
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      ...slot,
      x: Math.max(0, Math.min(0.98, minX)),
      y: Math.max(0, Math.min(0.98, minY)),
      w: Math.max(0.02, Math.min(1, maxX - minX)),
      h: Math.max(0.02, Math.min(1, maxY - minY)),
      rotation: 0,
      points: pts,
    };
  };

  const activateBendMode = () => {
    if (slots.length === 0) {
      setStatusBanner({
        type: 'warning',
        text: 'Hãy bấm Auto Detect hoặc Vẽ ô trước để có vùng ảnh rồi mới bẻ viền nhé!',
      });
      return;
    }
    const targetIdx = selectedIdx >= 0 && selectedIdx < slots.length ? selectedIdx : 0;
    setSelectedIdx(targetIdx);
    const target = slots[targetIdx];
    if (!target.points || target.points.length < 3) {
      const pts = ensureSlotPoints(target);
      const next = slots.map((s, i) => (i === targetIdx ? syncSlotBoundsFromPoints(s, pts) : s));
      pushHistory(next, workingImageUrl);
    }
    setTool('bend');
    setStatusBanner({
      type: 'info',
      text: `Đang bẻ viền ô #${targetIdx + 1}: Kéo các chấm hồng để uốn viền, bấm dấu (+) giữa cạnh để thêm điểm, nhấp đúp điểm để xóa.`,
    });
  };

  const handleVertexPointerDown = (
    e: React.PointerEvent,
    slotIndex: number,
    vertexIndex: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canvasBoxRef.current) return;
    const rect = canvasBoxRef.current.getBoundingClientRect();
    const baseSlots = slots;
    const basePts = ensureSlotPoints(baseSlots[slotIndex]);
    let latestSlots = baseSlots;

    const onMove = (ev: PointerEvent) => {
      const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
      const nextPts = basePts.map((p, i) => (i === vertexIndex ? { x: nx, y: ny } : p));
      latestSlots = baseSlots.map((s, i) =>
        i === slotIndex ? syncSlotBoundsFromPoints(s, nextPts) : s
      );
      setSlots(latestSlots);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      pushHistory(latestSlots, workingImageUrl);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleInsertVertex = (slotIndex: number, afterIdx: number) => {
    const slot = slots[slotIndex];
    if (!slot) return;
    const pts = ensureSlotPoints(slot);
    const a = pts[afterIdx];
    const b = pts[(afterIdx + 1) % pts.length];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const nextPts = [...pts.slice(0, afterIdx + 1), mid, ...pts.slice(afterIdx + 1)];
    const nextSlots = slots.map((s, i) =>
      i === slotIndex ? syncSlotBoundsFromPoints(s, nextPts) : s
    );
    pushHistory(nextSlots, workingImageUrl);
  };

  const handleDeleteVertex = (slotIndex: number, vertexIndex: number) => {
    const slot = slots[slotIndex];
    if (!slot) return;
    const pts = ensureSlotPoints(slot);
    if (pts.length <= 3) return;
    const nextPts = pts.filter((_, i) => i !== vertexIndex);
    const nextSlots = slots.map((s, i) =>
      i === slotIndex ? syncSlotBoundsFromPoints(s, nextPts) : s
    );
    pushHistory(nextSlots, workingImageUrl);
  };

  const handleSubdivideBendSlot = () => {
    if (selectedIdx < 0 || selectedIdx >= slots.length) return;
    const slot = slots[selectedIdx];
    const pts = ensureSlotPoints(slot);
    if (pts.length >= 32) return;
    const nextPts: { x: number; y: number }[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      nextPts.push(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
    const nextSlots = slots.map((s, i) =>
      i === selectedIdx ? syncSlotBoundsFromPoints(s, nextPts) : s
    );
    pushHistory(nextSlots, workingImageUrl);
  };

  const handleResetBendSlot = () => {
    if (selectedIdx < 0 || selectedIdx >= slots.length) return;
    const nextSlots = slots.map((s, i) =>
      i === selectedIdx ? { ...s, points: undefined } : s
    );
    pushHistory(nextSlots, workingImageUrl);
    setTool('select');
  };

  const handlePunchBentPolygon = async () => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl || selectedIdx < 0 || selectedIdx >= slots.length) return;
    const slot = slots[selectedIdx];
    const pts = ensureSlotPoints(slot);
    setBusy(true);
    try {
      const img = new Image();
      img.src = srcUrl;
      await new Promise<void>((res) => {
        img.onload = () => res();
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const px = p.x * c.width;
        const py = p.y * c.height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const nextUrl = c.toDataURL('image/png');
      setHasNativeAlphaHoles(true);
      pushHistory(slots, nextUrl);
      setStatusBanner({
        type: 'success',
        text: `Đã đục lỗ trong suốt đúng theo đường viền đã bẻ của ô #${selectedIdx + 1}!`,
      });
    } finally {
      setBusy(false);
    }
  };

  // Paint Shape Drawing (Line + 11 full MS Paint Shapes with live preview!)
  const beginPaintShape = async (e: React.PointerEvent, shape: 'line' | PaintShapeKind) => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl || !canvasBoxRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const boxRect = canvasBoxRef.current.getBoundingClientRect();
    const img = new Image();
    img.src = srcUrl;
    await new Promise<void>((res) => {
      img.onload = () => res();
    });
    const w = img.naturalWidth;
    const h = img.naturalHeight;

    let pCanvas = paintCanvasRef.current;
    if (!pCanvas) {
      pCanvas = document.createElement('canvas');
      paintCanvasRef.current = pCanvas;
    }
    pCanvas.width = w;
    pCanvas.height = h;
    const ctx = pCanvas.getContext('2d');
    if (!ctx) return;

    const startX = ((e.clientX - boxRect.left) / boxRect.width) * w;
    const startY = ((e.clientY - boxRect.top) / boxRect.height) * h;
    const strokeW = Math.max(2, Math.round((brushSize / boxRect.width) * w * 0.45));

    const finishPath = () => {
      if (shapeFilled) ctx.fill();
      else ctx.stroke();
    };

    const drawPolygon = (cx: number, cy: number, rx: number, ry: number, sides: number) => {
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i * Math.PI * 2) / sides - Math.PI / 2;
        const x = cx + Math.cos(a) * rx;
        const y = cy + Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      finishPath();
    };

    const renderPreview = (clientX: number, clientY: number) => {
      const curX = ((clientX - boxRect.left) / boxRect.width) * w;
      const curY = ((clientY - boxRect.top) / boxRect.height) * h;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(1, paintOpacity / 100));
      ctx.strokeStyle = paintColor;
      ctx.fillStyle = paintColor;
      ctx.lineWidth = strokeW;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const rx = Math.min(startX, curX);
      const ry = Math.min(startY, curY);
      const rw = Math.max(2, Math.abs(curX - startX));
      const rh = Math.max(2, Math.abs(curY - startY));
      const cx = rx + rw / 2;
      const cy = ry + rh / 2;

      if (shape === 'line') {
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(curX, curY);
        ctx.stroke();
      } else if (shape === 'rect') {
        if (shapeFilled) ctx.fillRect(rx, ry, rw, rh);
        else ctx.strokeRect(rx, ry, rw, rh);
      } else if (shape === 'round-rect') {
        const rad = Math.min(rw, rh) * 0.22;
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, rad);
        finishPath();
      } else if (shape === 'circle') {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw / 2, rh / 2, 0, 0, Math.PI * 2);
        finishPath();
      } else if (shape === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(cx, ry);
        ctx.lineTo(rx + rw, ry + rh);
        ctx.lineTo(rx, ry + rh);
        ctx.closePath();
        finishPath();
      } else if (shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(cx, ry);
        ctx.lineTo(rx + rw, cy);
        ctx.lineTo(cx, ry + rh);
        ctx.lineTo(rx, cy);
        ctx.closePath();
        finishPath();
      } else if (shape === 'pentagon') {
        drawPolygon(cx, cy, rw / 2, rh / 2, 5);
      } else if (shape === 'hexagon') {
        drawPolygon(cx, cy, rw / 2, rh / 2, 6);
      } else if (shape === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const factor = i % 2 === 0 ? 0.5 : 0.22;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const x = cx + Math.cos(a) * rw * factor;
          const y = cy + Math.sin(a) * rh * factor;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        finishPath();
      } else if (shape === 'heart') {
        ctx.beginPath();
        ctx.moveTo(cx, ry + rh);
        ctx.bezierCurveTo(rx - rw * 0.12, ry + rh * 0.52, rx + rw * 0.08, ry - rh * 0.08, cx, ry + rh * 0.3);
        ctx.bezierCurveTo(rx + rw * 0.92, ry - rh * 0.08, rx + rw * 1.12, ry + rh * 0.52, cx, ry + rh);
        ctx.closePath();
        finishPath();
      } else if (shape === 'arrow') {
        const dx = curX - startX;
        const dy = curY - startY;
        const angle = Math.atan2(dy, dx);
        const headLen = Math.max(strokeW * 3, Math.hypot(dx, dy) * 0.22);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(curX, curY);
        ctx.moveTo(curX - headLen * Math.cos(angle - Math.PI / 6), curY - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(curX, curY);
        ctx.lineTo(curX - headLen * Math.cos(angle + Math.PI / 6), curY - headLen * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
      } else if (shape === 'cloud') {
        ctx.beginPath();
        ctx.arc(rx + rw * 0.28, ry + rh * 0.62, Math.min(rw, rh) * 0.24, Math.PI * 0.5, Math.PI * 1.5);
        ctx.arc(rx + rw * 0.48, ry + rh * 0.38, Math.min(rw, rh) * 0.28, Math.PI * 1.0, Math.PI * 1.9);
        ctx.arc(rx + rw * 0.72, ry + rh * 0.58, Math.min(rw, rh) * 0.24, Math.PI * 1.4, Math.PI * 0.5);
        ctx.closePath();
        finishPath();
      }
      ctx.restore();

      setWorkingImageUrl(pCanvas!.toDataURL('image/png'));
    };

    const onMove = (ev: PointerEvent) => renderPreview(ev.clientX, ev.clientY);
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderPreview(ev.clientX, ev.clientY);
      const finalUrl = pCanvas!.toDataURL('image/png');
      pushHistory(slots, finalUrl);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Paint Bucket (Flood Fill Color at clicked point)
  const runPaintBucket = async (nx: number, ny: number) => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl) return;
    setBusy(true);
    try {
      const img = new Image();
      img.src = srcUrl;
      await new Promise<void>((res) => {
        img.onload = () => res();
      });
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      const sx = Math.min(w - 1, Math.max(0, Math.floor(nx * w)));
      const sy = Math.min(h - 1, Math.max(0, Math.floor(ny * h)));
      const sOff = (sy * w + sx) * 4;
      const sr = d[sOff], sg = d[sOff + 1], sb = d[sOff + 2], sa = d[sOff + 3];
      const [fr, fg, fb] = hexToRgba(paintColor);
      const fa = Math.round((Math.max(5, Math.min(100, paintOpacity)) / 100) * 255);
      const tol = Math.max(12, tolerance * 1.4);

      const vis = new Uint8Array(w * h);
      const q = new Int32Array(w * h);
      let hd = 0, tl = 0;
      const sIdx = sy * w + sx;
      vis[sIdx] = 1;
      q[tl++] = sIdx;

      const matches = (off: number) => {
        const da = Math.abs(d[off + 3] - sa);
        if (sa < 25) return d[off + 3] < 40;
        return (
          da <= 50 &&
          Math.abs(d[off] - sr) <= tol &&
          Math.abs(d[off + 1] - sg) <= tol &&
          Math.abs(d[off + 2] - sb) <= tol
        );
      };

      while (hd < tl) {
        const cur = q[hd++];
        const off = cur * 4;
        d[off] = fr;
        d[off + 1] = fg;
        d[off + 2] = fb;
        d[off + 3] = fa;
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx > 0 && !vis[cur - 1] && matches((cur - 1) * 4)) { vis[cur - 1] = 1; q[tl++] = cur - 1; }
        if (cx + 1 < w && !vis[cur + 1] && matches((cur + 1) * 4)) { vis[cur + 1] = 1; q[tl++] = cur + 1; }
        if (cy > 0 && !vis[cur - w] && matches((cur - w) * 4)) { vis[cur - w] = 1; q[tl++] = cur - w; }
        if (cy + 1 < h && !vis[cur + w] && matches((cur + w) * 4)) { vis[cur + w] = 1; q[tl++] = cur + w; }
      }

      ctx.putImageData(imgData, 0, 0);
      const nextUrl = c.toDataURL('image/png');
      pushHistory(slots, nextUrl);
      setStatusBanner({ type: 'info', text: `Đã đổ màu ${paintColor} bằng Thùng sơn!` });
    } finally {
      setBusy(false);
    }
  };

  // Eyedropper (Pick color from clicked pixel)
  const runEyedropper = async (nx: number, ny: number) => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl) return;
    const img = new Image();
    img.src = srcUrl;
    await new Promise<void>((res) => {
      img.onload = () => res();
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const sx = Math.min(c.width - 1, Math.max(0, Math.floor(nx * c.width)));
    const sy = Math.min(c.height - 1, Math.max(0, Math.floor(ny * c.height)));
    const px = ctx.getImageData(sx, sy, 1, 1).data;
    const hex = rgbToHex(px[0], px[1], px[2]);
    setPaintColor(hex);
    setStampColor(hex);
    setTool('brush');
    setStatusBanner({ type: 'success', text: `Đã hút mã màu ${hex} và chuyển sang Cọ vẽ!` });
  };

  // Stamp Cute Vector Sticker OR Uploaded Custom PNG Sticker on Frame
  const stampVectorSticker = async (nx: number, ny: number) => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl || !canvasBoxRef.current) return;
    const boxRect = canvasBoxRef.current.getBoundingClientRect();
    const img = new Image();
    img.src = srcUrl;
    await new Promise<void>((res) => {
      img.onload = () => res();
    });
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);

    const cx = nx * w;
    const cy = ny * h;
    const size = Math.max(16, Math.round((brushSize / boxRect.width) * w * 1.4));

    const customStk = selectedCustomStickerId
      ? customStickers.find((s) => s.id === selectedCustomStickerId)
      : null;

    if (customStk) {
      const stkImg = new Image();
      stkImg.src = customStk.dataUrl;
      await new Promise<void>((res) => {
        stkImg.onload = () => res();
      });
      const drawW = size * 2.2;
      const drawH = (stkImg.naturalHeight / Math.max(1, stkImg.naturalWidth)) * drawW;
      ctx.save();
      ctx.globalAlpha = Math.max(0.1, Math.min(1, paintOpacity / 100));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(stkImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
      ctx.restore();
      const nextUrl = c.toDataURL('image/png');
      pushHistory(slots, nextUrl);
      return;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = Math.max(0.1, Math.min(1, paintOpacity / 100));
    ctx.fillStyle = paintColor;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.lineJoin = 'round';

    if (stickerKind === 'heart') {
      ctx.beginPath();
      ctx.moveTo(0, size * 0.42);
      ctx.bezierCurveTo(-size, -size * 0.2, -size * 0.58, -size * 0.95, 0, -size * 0.35);
      ctx.bezierCurveTo(size * 0.58, -size * 0.95, size, -size * 0.2, 0, size * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (stickerKind === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? size * 0.72 : size * 0.32;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (stickerKind === 'sparkle') {
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.8);
      ctx.quadraticCurveTo(0, 0, size * 0.8, 0);
      ctx.quadraticCurveTo(0, 0, 0, size * 0.8);
      ctx.quadraticCurveTo(0, 0, -size * 0.8, 0);
      ctx.quadraticCurveTo(0, 0, 0, -size * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (stickerKind === 'flower') {
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * size * 0.34, Math.sin(a) * size * 0.34, size * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFF7D6';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (stickerKind === 'bow') {
      ctx.beginPath();
      ctx.ellipse(-size * 0.42, 0, size * 0.42, size * 0.26, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(size * 0.42, 0, size * 0.42, size * 0.26, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const nextUrl = c.toDataURL('image/png');
    pushHistory(slots, nextUrl);
  };

  // Canvas Pointer Down dispatcher
  const handleCanvasPointerDown = async (e: React.PointerEvent) => {
    const srcUrl = workingImageUrl || originalImageUrl;
    if (!srcUrl || !canvasBoxRef.current) return;
    const rect = canvasBoxRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (tool === 'eraser' || tool === 'restore' || tool === 'brush') {
      await beginBrushStroke(e, tool);
      return;
    }

    if (tool === 'line') {
      await beginPaintShape(e, 'line');
      return;
    }

    if (tool === 'shape') {
      await beginPaintShape(e, shapeKind);
      return;
    }

    if (tool === 'fill') {
      await runPaintBucket(nx, ny);
      return;
    }

    if (tool === 'eyedropper') {
      await runEyedropper(nx, ny);
      return;
    }

    if (tool === 'sticker') {
      await stampVectorSticker(nx, ny);
      return;
    }

    if (tool === 'magic-eraser') {
      setBusy(true);
      try {
        const nextUrl = await magicEraseColorAt(srcUrl, nx, ny, tolerance);
        setHasNativeAlphaHoles(true);
        pushHistory(slots, nextUrl);
        setStatusBanner({
          type: 'info',
          text: 'Tẩy màu (Magic Eraser) đã xóa vùng màu vừa chọn thành trong suốt!',
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (tool === 'text') {
      if (!stampText.trim()) return;
      setBusy(true);
      try {
        const nextUrl = await stampTextOnFrame(srcUrl, {
          text: stampText.trim(),
          normX: nx,
          normY: ny,
          fontSizePct: stampSizePct,
          color: stampColor,
        });
        pushHistory(slots, nextUrl);
        setStatusBanner({
          type: 'success',
          text: `Đã chèn chữ "${stampText.trim()}" lên khung ảnh!`,
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (tool === 'wand') {
      setBusy(true);
      try {
        const found = await magicWandSelectSlot(srcUrl, nx, ny, tolerance);
        if (found) {
          const next = [...slots, found];
          pushHistory(next, workingImageUrl);
          setSelectedIdx(next.length - 1);
          setTool('select');
          setStatusBanner({
            type: 'info',
            text: `Magic Wand đã chọn vùng ảnh #${next.length} (${found.rotation || 0}°). Kéo thả 4 góc để căn chỉnh ngay!`,
          });
        } else {
          setStatusBanner({
            type: 'warning',
            text: 'Vùng bạn click quá nhỏ. Thử tăng Tolerance hoặc dùng công cụ Vẽ ô mới.',
          });
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (tool === 'draw') {
      e.preventDefault();
      const startX = nx;
      const startY = ny;
      setDrawDraft({ x: startX, y: startY, w: 0.01, h: 0.01, rotation: 0 });

      const onMove = (ev: PointerEvent) => {
        const cx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        const cy = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
        setDrawDraft({
          x: Math.min(startX, cx),
          y: Math.min(startY, cy),
          w: Math.max(0.02, Math.abs(cx - startX)),
          h: Math.max(0.02, Math.abs(cy - startY)),
          rotation: 0,
        });
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const cx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        const cy = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
        const w = Math.abs(cx - startX);
        const h = Math.abs(cy - startY);
        setDrawDraft(null);
        if (w >= 0.04 && h >= 0.04) {
          const created: FrameSlotRect = {
            id: `draw-${Date.now()}`,
            x: Math.min(startX, cx),
            y: Math.min(startY, cy),
            w,
            h,
            rotation: 0,
            confidence: 'high',
          };
          const next = [...slots, created];
          pushHistory(next, workingImageUrl);
          setSelectedIdx(next.length - 1);
          setTool('select');
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }
  };

  // Drag Move / 4-Corner Resize existing slot
  const handleSlotPointerDown = (
    e: React.PointerEvent,
    idx: number,
    action: 'move' | 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    if (tool !== 'select') return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedIdx(idx);

    const rect = canvasBoxRef.current?.getBoundingClientRect();
    if (!rect) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...slots[idx] };
    let latestSlots = slots;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      latestSlots = slots.map((s, i) => {
        if (i !== idx) return s;
        if (action === 'move') {
          return {
            ...s,
            x: Math.max(-0.08, Math.min(1 - orig.w + 0.08, orig.x + dx)),
            y: Math.max(-0.08, Math.min(1 - orig.h + 0.08, orig.y + dy)),
          };
        }

        let nx = orig.x;
        let ny = orig.y;
        let nw = orig.w;
        let nh = orig.h;

        if (action === 'se' || action === 'ne') {
          nw = Math.max(0.05, Math.min(1 - orig.x + 0.08, orig.w + dx));
        }
        if (action === 'sw' || action === 'nw') {
          const clampedDx = Math.min(orig.w - 0.05, dx);
          nx = Math.max(-0.08, orig.x + clampedDx);
          nw = orig.w - (nx - orig.x);
        }
        if (action === 'se' || action === 'sw') {
          nh = Math.max(0.05, Math.min(1 - orig.y + 0.08, orig.h + dy));
        }
        if (action === 'ne' || action === 'nw') {
          const clampedDy = Math.min(orig.h - 0.05, dy);
          ny = Math.max(-0.08, orig.y + clampedDy);
          nh = orig.h - (ny - orig.y);
        }

        return { ...s, x: nx, y: ny, w: nw, h: nh };
      });
      setSlots(latestSlots);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      pushHistory(latestSlots, workingImageUrl);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const updateSelectedSlot = (patch: Partial<FrameSlotRect>, recordHistory = true) => {
    if (selectedIdx < 0 || selectedIdx >= slots.length) return;
    const next = slots.map((s, i) => (i === selectedIdx ? { ...s, ...patch } : s));
    if (recordHistory) pushHistory(next, workingImageUrl);
    else setSlots(next);
  };

  const moveSlotOrder = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slots.length) return;
    const next = [...slots];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    pushHistory(next, workingImageUrl);
    setSelectedIdx(target);
  };

  const deleteSlot = (idx: number) => {
    const next = slots.filter((_, i) => i !== idx);
    pushHistory(next, workingImageUrl);
    setSelectedIdx(Math.min(idx, next.length - 1));
  };

  const isAdjusted =
    adjustments.brightness !== 100 ||
    adjustments.contrast !== 100 ||
    adjustments.saturation !== 100 ||
    adjustments.hue !== 0;

  // Build final image URL (bakes any pending color adjustments + transparency cutout)
  const buildFinalFrameImage = async (): Promise<string> => {
    let baseUrl = workingImageUrl || originalImageUrl;
    if (isAdjusted) {
      baseUrl = await bakeColorAdjustments(baseUrl, adjustments);
    }
    if (cutoutMode === 'native-alpha' || hasNativeAlphaHoles) {
      return baseUrl;
    }
    return slots.length > 0
      ? await processFrameTransparency(baseUrl, slots, { tolerance, featherPx, cutoutMode })
      : baseUrl;
  };

  // Live Preview with real photos
  const handlePreviewComposed = async () => {
    if (!workingImageUrl && !originalImageUrl) return;
    if (slots.length === 0) return;
    setBusy(true);
    try {
      const freshProcessed = await buildFinalFrameImage();
      const tempTemplate: FrameTemplate = {
        id: editingTemplate?.id || 'preview-temp',
        name: name || 'Xem trước Template',
        layout,
        cuts: slots.length,
        bgColor: editingTemplate?.bgColor || '#FFF7FB',
        accentColor: editingTemplate?.accentColor || '#EC72A8',
        textColor: editingTemplate?.textColor || '#3B2F63',
        borderColor: editingTemplate?.borderColor || '#FCD7E8',
        badge,
        decorType: editingTemplate?.decorType || 'sparkle',
        subtitle,
        originalImageUrl,
        processedImageUrl: freshProcessed,
        frameImageUrl: freshProcessed,
        canvasWidth: canvasSize.w,
        canvasHeight: canvasSize.h,
        processedStatus: 'processed',
        slots,
      };
      const composed = await renderPhotostripDataUrl({
        photos: samplePhotos,
        template: tempTemplate,
        style: activeStyle,
      });
      setPreviewDataUrl(composed);
      setPreviewOpen(true);
    } finally {
      setBusy(false);
    }
  };

  // Save Template (create new OR update existing)
  const handleSave = async () => {
    if (!workingImageUrl && !originalImageUrl) return;
    setBusy(true);
    try {
      const finalProcessed = await buildFinalFrameImage();
      const finalCuts = Math.max(1, slots.length);
      const finalLayout: PhotostripLayout =
        finalCuts === 2 ? '2-cut' : finalCuts === 3 ? '3-cut' : finalCuts === 4 ? '4-cut' : 'custom';

      const cleanName = name.trim() || `Template ${finalCuts}-ô`;
      const savedTemplate: FrameTemplate = {
        id: editingTemplate?.id || `tpl-${Date.now()}`,
        name: cleanName,
        layout: finalLayout,
        cuts: finalCuts,
        bgColor: editingTemplate?.bgColor || '#FFF7FB',
        accentColor: editingTemplate?.accentColor || '#EC72A8',
        textColor: editingTemplate?.textColor || '#3B2F63',
        borderColor: editingTemplate?.borderColor || '#FCD7E8',
        badge: badge.trim() || `${finalCuts}-ô`,
        decorType: editingTemplate?.decorType || 'sparkle',
        subtitle: subtitle.trim(),
        originalImageUrl: originalImageUrl || finalProcessed,
        processedImageUrl: finalProcessed,
        frameImageUrl: finalProcessed,
        canvasWidth: canvasSize.w,
        canvasHeight: canvasSize.h,
        processedStatus: 'processed',
        slots: slots.map((s, i) => ({ ...s, order: i + 1, confidence: 'high' })),
        aspectRatioLabel: ratioLabel,
        dimensions: `${canvasSize.w}×${canvasSize.h}px`,
        isCustom: editingTemplate ? editingTemplate.isCustom : true,
      };

      onSaveTemplate(savedTemplate);
    } finally {
      setBusy(false);
    }
  };

  const activeSlot = selectedIdx >= 0 && selectedIdx < slots.length ? slots[selectedIdx] : null;
  const displayUrl = viewMode === 'original' && originalImageUrl ? originalImageUrl : workingImageUrl;
  const aspectVal = canvasSize.w / Math.max(1, canvasSize.h);
  const baseWidth = aspectVal >= 1 ? 440 : 300;
  const scaledWidth = Math.round((baseWidth * zoom) / 100);

  return (
    <div className="studio-card rounded-[28px] p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#EC72A8]/12">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEAF3] px-2.5 py-0.5 text-[10.5px] font-bold text-[#CE4785]">
              <Sparkles className="h-3 w-3 text-[#EA86B6]" />
              {editingTemplate ? 'Chỉnh sửa khung ảnh' : 'Photoshop Frame Studio'}
            </span>
            <h3 className="font-display text-[16px] font-extrabold text-[#3D2232]">
              {editingTemplate
                ? `Đang sửa: ${editingTemplate.name}`
                : 'Tạo & Chỉnh sửa khung ảnh chuyên nghiệp'}
            </h3>
          </div>
          <p className="text-[12px] text-[#916C80] mt-0.5">
            Đầy đủ công cụ Photoshop: Cục tẩy, Phục hồi nét, Tẩy màu, Chỉnh sáng/màu, Xoay/Lật, Chèn chữ &amp; Tự nhận diện Photo Slots
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="p-2 rounded-xl bg-[#FFF2F7] hover:bg-[#FFE3F0] text-[#665D80] cursor-pointer"
          title="Đóng trình chỉnh sửa"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/14 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-3.5 py-2 text-[12px] font-bold text-white shadow-xs cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{workingImageUrl ? 'Đổi ảnh khung' : 'Upload Template'}</span>
          </button>

          <button
            type="button"
            disabled={!workingImageUrl || busy}
            onClick={() => runAutoDetect()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-[#FFEAF3] border border-[#EC72A8]/20 px-3 py-2 text-[12px] font-bold text-[#5A41C6] cursor-pointer disabled:opacity-45"
          >
            <ScanSearch className="h-3.5 w-3.5" />
            <span>Auto Detect</span>
          </button>

          <button
            type="button"
            disabled={!workingImageUrl || slots.length === 0 || busy}
            onClick={handleRemoveSelectedAreas}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF0F6] hover:bg-[#FCE0EE] border border-[#F48BB8]/40 px-3 py-2 text-[12px] font-bold text-[#C84E8A] cursor-pointer disabled:opacity-45"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Đục lỗ các vùng đã chọn</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            className="p-2 rounded-xl bg-white hover:bg-[#FFF2F7] border border-[#EC72A8]/16 text-[#7A5468] cursor-pointer disabled:opacity-35"
            title="Hoàn tác (Undo)"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            className="p-2 rounded-xl bg-white hover:bg-[#FFF2F7] border border-[#EC72A8]/16 text-[#7A5468] cursor-pointer disabled:opacity-35"
            title="Làm lại (Redo)"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={!workingImageUrl || slots.length === 0 || busy}
            onClick={handlePreviewComposed}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-[#FFF2F7] border border-[#EC72A8]/20 px-3 py-2 text-[12px] font-bold text-[#5A41C6] cursor-pointer disabled:opacity-45"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            disabled={!workingImageUrl || slots.length === 0 || busy}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl lavender-pill-active px-4 py-2 text-[12px] font-bold text-white cursor-pointer disabled:opacity-45"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{editingTemplate ? 'Lưu cập nhật' : 'Save Template'}</span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {statusBanner && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-[12.5px] font-semibold border ${
            statusBanner.type === 'success'
              ? 'bg-[#ECFDF5] border-[#10B981]/25 text-[#146C4C]'
              : statusBanner.type === 'warning'
              ? 'bg-[#FFFBEB] border-[#F59E0B]/35 text-[#92400E]'
              : 'bg-[#FFF2F7] border-[#EC72A8]/25 text-[#5A41C6]'
          }`}
        >
          {statusBanner.type === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0 text-[#EC72A8]" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Main Photoshop Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_350px] gap-5 items-start">
        {/* Left: Photoshop Canvas Area */}
        <div className="rounded-3xl bg-[#F4F0FC] border border-[#EC72A8]/16 p-4 flex flex-col items-center gap-3 min-h-[500px] overflow-auto">
          {/* Always-visible Photoshop Tool Dock & Zoom Bar */}
          {workingImageUrl && (
            <div className="flex flex-wrap items-center justify-between w-full gap-2 rounded-2xl bg-white/95 border border-[#EC72A8]/14 px-3 py-2">
              {/* Tool Palette (Slots + Full Paint & Photoshop Suite) */}
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'select', label: 'Chọn / Kéo', icon: MousePointer2 },
                    { id: 'bend', label: 'Bẻ viền', icon: PenTool },
                    { id: 'wand', label: 'Magic Wand', icon: Wand2 },
                    { id: 'draw', label: 'Vẽ ô', icon: PlusSquare },
                    { id: 'brush', label: 'Cọ vẽ', icon: Pencil },
                    { id: 'fill', label: 'Thùng sơn', icon: PaintBucket },
                    { id: 'eyedropper', label: 'Hút màu', icon: Pipette },
                    { id: 'line', label: 'Đường thẳng', icon: Minus },
                    { id: 'shape', label: 'Hình khối', icon: Shapes },
                    { id: 'sticker', label: 'Sticker', icon: Heart },
                    { id: 'eraser', label: 'Cục tẩy', icon: Eraser },
                    { id: 'restore', label: 'Phục hồi', icon: Paintbrush },
                    { id: 'magic-eraser', label: 'Tẩy màu', icon: Sparkles },
                    { id: 'text', label: 'Chèn chữ', icon: Type },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'bend') activateBendMode();
                        else setTool(item.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'lavender-pill-active text-white'
                          : 'bg-[#F6F2FD] text-[#665D80] hover:bg-[#FFE3F0]'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Zoom & Before/After */}
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1 rounded-full bg-[#FFF2F7] px-2 py-0.5 border border-[#EC72A8]/14">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(50, z - 15))}
                    className="p-1 text-[#855F73] hover:text-[#C94280] cursor-pointer"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(100)}
                    className="text-[11px] font-bold text-[#4B3A8C] min-w-[36px] text-center cursor-pointer"
                  >
                    {zoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(200, z + 15))}
                    className="p-1 text-[#855F73] hover:text-[#C94280] cursor-pointer"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                {originalImageUrl && originalImageUrl !== workingImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setViewMode((v) => (v === 'working' ? 'original' : 'working'))
                    }
                    className="rounded-full bg-[#FFEAF3] px-2.5 py-1 text-[11px] font-bold text-[#C94280] cursor-pointer"
                  >
                    {viewMode === 'working' ? 'Xem gốc' : 'Xem bản sửa'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Contextual Free-Bend Border Sub-bar */}
          {workingImageUrl && tool === 'bend' && activeSlot && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-white/95 border border-[#EC65A9]/25 px-3.5 py-2 text-[11.5px] shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 items-center rounded-full lavender-pill-active px-2.5 text-[10.5px] font-extrabold text-white">
                  Ô #{selectedIdx + 1} • {ensureSlotPoints(activeSlot).length} điểm
                </span>
                <span className="text-[#664055] font-semibold">
                  Kéo chấm hồng để bẻ viền • Bấm <strong>(+)</strong> để thêm điểm • Nhấp đúp điểm để xóa
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSubdivideBendSlot}
                  className="rounded-full bg-[#FFF0F7] hover:bg-[#FFE1EF] border border-[#EC65A9]/25 px-3 py-1 text-[11px] font-bold text-[#C94280] cursor-pointer"
                >
                  + Thêm điểm đều
                </button>
                <button
                  type="button"
                  onClick={handlePunchBentPolygon}
                  className="rounded-full lavender-gradient px-3 py-1 text-[11px] font-bold text-white shadow-2xs cursor-pointer"
                >
                  Đục lỗ theo viền này
                </button>
                <button
                  type="button"
                  onClick={handleResetBendSlot}
                  className="rounded-full bg-[#F5F1FC] hover:bg-[#EAE1FF] px-3 py-1 text-[11px] font-bold text-[#664055] cursor-pointer"
                >
                  Đặt lại ô vuông
                </button>
              </div>
            </div>
          )}

          {/* Contextual MS Paint Ribbon (Colors, Brush Size, Opacity, Fill/Stroke, 11 Shapes, Stickers) */}
          {workingImageUrl &&
            ['brush', 'fill', 'eyedropper', 'line', 'shape', 'sticker'].includes(tool) && (
              <div className="w-full rounded-2xl bg-white/95 border border-[#EC72A8]/18 px-3.5 py-2.5 space-y-2 text-[11.5px] shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  {/* Color Swatches + Custom Color Picker */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[#664055] mr-1">Màu Paint:</span>
                    {PAINT_PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPaintColor(c)}
                        style={{ backgroundColor: c }}
                        className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                          paintColor.toLowerCase() === c.toLowerCase()
                            ? 'scale-115 ring-2 ring-[#EC65A9] border-white shadow-xs'
                            : 'border-[#D9B8CB] hover:scale-110'
                        }`}
                        title={c}
                      />
                    ))}
                    <label
                      className="inline-flex items-center gap-1 rounded-full bg-[#FFF2F7] border border-[#EC72A8]/25 px-2 py-0.5 cursor-pointer"
                      title="Chọn màu tùy ý"
                    >
                      <input
                        type="color"
                        value={paintColor}
                        onChange={(e) => setPaintColor(e.target.value)}
                        className="h-4 w-4 bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-[10.5px] font-bold text-[#C94280]">{paintColor}</span>
                    </label>
                  </div>

                  {/* Size & Opacity Controls */}
                  <div className="flex flex-wrap items-center gap-3">
                    {tool !== 'fill' && tool !== 'eyedropper' && (
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[#665D80]">Cỡ: {brushSize}px</span>
                        <input
                          type="range"
                          min={2}
                          max={80}
                          value={brushSize}
                          onChange={(e) => setBrushSize(Number(e.target.value))}
                          className="w-20 accent-[#EC72A8] cursor-pointer"
                        />
                      </div>
                    )}
                    {tool !== 'eyedropper' && (
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[#665D80]">Độ đậm: {paintOpacity}%</span>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={paintOpacity}
                          onChange={(e) => setPaintOpacity(Number(e.target.value))}
                          className="w-16 accent-[#EC72A8] cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Extra Controls for 11 Full MS Paint Shapes (Stroke vs Fill) */}
                {tool === 'shape' && (
                  <div className="space-y-2 pt-1.5 border-t border-[#F9D8EA]/70">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[#664055] mr-1">Chọn hình:</span>
                      {(
                        [
                          { id: 'rect', label: '▭ Chữ nhật' },
                          { id: 'round-rect', label: '▢ Bo góc' },
                          { id: 'circle', label: '◯ Tròn / Elip' },
                          { id: 'triangle', label: '△ Tam giác' },
                          { id: 'diamond', label: '◇ Hình thoi' },
                          { id: 'pentagon', label: '⬠ Ngũ giác' },
                          { id: 'hexagon', label: '⬡ Lục giác' },
                          { id: 'star', label: '★ Ngôi sao' },
                          { id: 'heart', label: '♥ Trái tim' },
                          { id: 'arrow', label: '➜ Mũi tên' },
                          { id: 'cloud', label: '☁ Đám mây' },
                        ] as const
                      ).map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => setShapeKind(sh.id)}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer transition-all ${
                            shapeKind === sh.id
                              ? 'lavender-pill-active text-white'
                              : 'bg-[#FFF2F7] text-[#7A5468] hover:bg-[#FFE3F0]'
                          }`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>

                    {shapeKind !== 'arrow' && (
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#664055]">Kiểu vẽ:</span>
                        <button
                          type="button"
                          onClick={() => setShapeFilled(false)}
                          className={`rounded-full px-3 py-0.5 text-[11px] font-bold cursor-pointer ${
                            !shapeFilled
                              ? 'lavender-pill-active text-white'
                              : 'bg-[#FFF2F7] text-[#7A5468]'
                          }`}
                        >
                          Chỉ viền
                        </button>
                        <button
                          type="button"
                          onClick={() => setShapeFilled(true)}
                          className={`rounded-full px-3 py-0.5 text-[11px] font-bold cursor-pointer ${
                            shapeFilled
                              ? 'lavender-pill-active text-white'
                              : 'bg-[#FFF2F7] text-[#7A5468]'
                          }`}
                        >
                          Tô kín màu
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {tool === 'sticker' && (
                  <div className="space-y-2 pt-1.5 border-t border-[#F9D8EA]/70">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[#664055] mr-1">Chọn hình dán:</span>
                      {(
                        [
                          { id: 'heart', label: 'Trái tim ♥' },
                          { id: 'star', label: 'Ngôi sao ★' },
                          { id: 'sparkle', label: 'Lấp lánh ✦' },
                          { id: 'flower', label: 'Bông hoa ✿' },
                          { id: 'bow', label: 'Nơ xinh 🎀' },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setStickerKind(st.id);
                            setSelectedCustomStickerId(null);
                          }}
                          className={`rounded-full px-3 py-0.5 text-[11px] font-bold cursor-pointer ${
                            !selectedCustomStickerId && stickerKind === st.id
                              ? 'lavender-pill-active text-white'
                              : 'bg-[#FFF2F7] text-[#7A5468] hover:bg-[#FFE3F0]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}

                      <input
                        ref={stickerUploadInputRef}
                        type="file"
                        accept="image/png,image/webp,image/jpeg,image/gif"
                        multiple
                        onChange={handleUploadCustomStickers}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => stickerUploadInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#EC65A9] to-[#F595C4] hover:brightness-105 px-3 py-0.5 text-[11px] font-bold text-white shadow-2xs cursor-pointer"
                      >
                        <Upload className="h-3 w-3" />
                        <span>+ Thêm hình dán</span>
                      </button>
                    </div>

                    {customStickers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-[10.5px] font-bold text-[#9E758A]">
                          Hình dán của bạn ({customStickers.length}):
                        </span>
                        {customStickers.map((stk) => {
                          const active = selectedCustomStickerId === stk.id;
                          return (
                            <div key={stk.id} className="relative group">
                              <button
                                type="button"
                                onClick={() => setSelectedCustomStickerId(stk.id)}
                                title={`Dán "${stk.name}"`}
                                className={`flex h-10 w-10 items-center justify-center rounded-xl border p-1 bg-[#FFF9FC] transition-all cursor-pointer ${
                                  active
                                    ? 'border-[#EC65A9] ring-2 ring-[#EC65A9]/30 scale-105 bg-white'
                                    : 'border-[#F7C6DF] hover:border-[#EC65A9]'
                                }`}
                              >
                                <img
                                  src={stk.dataUrl}
                                  alt={stk.name}
                                  className="h-full w-full object-contain"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomSticker(stk.id)}
                                title="Xóa hình dán"
                                className="absolute -top-1.5 -right-1.5 hidden group-hover:flex h-4 w-4 items-center justify-center rounded-full bg-[#EC65A9] text-white shadow-xs cursor-pointer"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

          {/* Contextual Brush / Text Sub-bar */}
          {workingImageUrl && (tool === 'eraser' || tool === 'restore') && (
            <div className="w-full flex items-center justify-between gap-3 rounded-xl bg-white/90 border border-[#EC72A8]/14 px-3.5 py-2 text-[11.5px]">
              <span className="font-bold text-[#5A41C6]">
                {tool === 'eraser'
                  ? 'Chế độ Cục tẩy: Giữ chuột và tô trực tiếp lên vùng cần xóa trong suốt'
                  : 'Chế độ Phục hồi: Tô lên vùng vừa tẩy để lấy lại nét ảnh gốc'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-semibold text-[#665D80]">Cỡ cọ: {brushSize}px</span>
                <input
                  type="range"
                  min={6}
                  max={80}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-28 accent-[#EC72A8] cursor-pointer"
                />
              </div>
            </div>
          )}

          {workingImageUrl && tool === 'text' && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white/90 border border-[#EC72A8]/14 px-3.5 py-2 text-[11.5px]">
              <input
                value={stampText}
                onChange={(e) => setStampText(e.target.value)}
                placeholder="Nhập chữ muốn chèn..."
                className="flex-1 min-w-[160px] rounded-lg bg-[#FFF8FB] border border-[#EC72A8]/20 px-2.5 py-1 text-[12px] outline-none"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={stampColor}
                  onChange={(e) => setStampColor(e.target.value)}
                  className="h-6 w-8 rounded cursor-pointer"
                />
                <span className="text-[#665D80] font-semibold">Cỡ {stampSizePct}%</span>
                <input
                  type="range"
                  min={3}
                  max={14}
                  value={stampSizePct}
                  onChange={(e) => setStampSizePct(Number(e.target.value))}
                  className="w-20 accent-[#EC72A8]"
                />
                <span className="text-[#DB5492] font-bold">→ Click lên khung để dán chữ!</span>
              </div>
            </div>
          )}

          {!workingImageUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 w-full min-h-[380px] rounded-2xl border-2 border-dashed border-[#C7B7FA] bg-white/80 hover:bg-white flex flex-col items-center justify-center text-center p-8 cursor-pointer transition-colors"
            >
              <div className="h-16 w-16 rounded-3xl lavender-gradient text-white flex items-center justify-center shadow-md mb-4">
                <Upload className="h-7 w-7" />
              </div>
              <h4 className="font-display text-[16px] font-extrabold text-[#3D2232]">
                Tải lên khung ảnh Photobooth (JPG / PNG)
              </h4>
              <p className="text-[12.5px] text-[#916C80] mt-1.5 max-w-md">
                Tự động nhận diện vùng ảnh, chỉnh màu, tẩy nét, phục hồi, xoay lật và xuất PNG Alpha ngay trong trình duyệt.
              </p>
            </div>
          ) : (
            <div className="p-2 flex items-center justify-center">
              <div
                ref={canvasBoxRef}
                onPointerDown={handleCanvasPointerDown}
                style={{
                  width: `${scaledWidth}px`,
                  aspectRatio: `${canvasSize.w} / ${canvasSize.h}`,
                  backgroundImage:
                    'linear-gradient(45deg, #ebe6f7 25%, transparent 25%), linear-gradient(-45deg, #ebe6f7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ebe6f7 75%), linear-gradient(-45deg, transparent 75%, #ebe6f7 75%)',
                  backgroundSize: '18px 18px',
                  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                }}
                className={`relative rounded-2xl overflow-hidden shadow-xl border-2 border-white bg-white select-none touch-none ${
                  tool === 'select' ? 'cursor-default' : 'cursor-crosshair'
                }`}
              >
                <img
                  src={displayUrl}
                  alt="Template Canvas"
                  draggable={false}
                  style={{ filter: viewMode === 'working' ? buildCssFilter(adjustments) : 'none' }}
                  className="h-full w-full object-fill pointer-events-none select-none"
                />

                {/* Custom Bent Polygon SVG Outlines for all bent slots */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full z-25"
                >
                  {slots.map((slot, idx) => {
                    const isSelected = idx === selectedIdx;
                    const hasPts = slot.points && slot.points.length >= 3;
                    if (!hasPts && !(tool === 'bend' && isSelected)) return null;
                    const pts = ensureSlotPoints(slot);
                    const polyStr = pts.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
                    return (
                      <polygon
                        key={`poly-${slot.id || idx}`}
                        points={polyStr}
                        fill={
                          tool === 'bend' && isSelected
                            ? 'rgba(236, 101, 169, 0.20)'
                            : 'rgba(16, 185, 129, 0.14)'
                        }
                        stroke={tool === 'bend' && isSelected ? '#EC65A9' : '#10B981'}
                        strokeWidth={tool === 'bend' && isSelected ? 0.9 : 0.6}
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}
                </svg>

                {/* Interactive Draggable Vertices & Edge (+) Midpoints in Free-Bend Mode */}
                {tool === 'bend' &&
                  selectedIdx >= 0 &&
                  selectedIdx < slots.length &&
                  (() => {
                    const pts = ensureSlotPoints(slots[selectedIdx]);
                    return (
                      <div className="absolute inset-0 z-30 pointer-events-none">
                        {/* Midpoint (+) buttons to add new bend points anywhere */}
                        {pts.map((p, vIdx) => {
                          const next = pts[(vIdx + 1) % pts.length];
                          const mx = ((p.x + next.x) / 2) * 100;
                          const my = ((p.y + next.y) / 2) * 100;
                          return (
                            <button
                              key={`mid-${vIdx}`}
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleInsertVertex(selectedIdx, vIdx);
                              }}
                              style={{ left: `${mx}%`, top: `${my}%` }}
                              title="Bấm để thêm điểm bẻ mới trên cạnh này"
                              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex h-4 w-4 items-center justify-center rounded-full bg-white/95 border border-[#EC65A9] text-[10px] font-black text-[#EC65A9] shadow-xs hover:scale-125 hover:bg-[#EC65A9] hover:text-white transition-transform cursor-pointer"
                            >
                              +
                            </button>
                          );
                        })}

                        {/* Draggable Vertex Dots */}
                        {pts.map((p, vIdx) => (
                          <div
                            key={`v-${vIdx}`}
                            onPointerDown={(e) => handleVertexPointerDown(e, selectedIdx, vIdx)}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              handleDeleteVertex(selectedIdx, vIdx);
                            }}
                            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                            title="Kéo để bẻ viền • Nhấp đúp để xóa điểm"
                            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-[2.5px] border-[#EC65A9] shadow-md hover:scale-125 transition-transform cursor-grab active:cursor-grabbing"
                          />
                        ))}
                      </div>
                    );
                  })()}

                {/* Photo Slots Overlay */}
                {slots.map((slot, idx) => {
                  const isSelected = idx === selectedIdx;
                  const isSuspected = slot.confidence === 'suspected';
                  const hasCustomPoly = Boolean(slot.points && slot.points.length >= 3);
                  if (tool === 'bend' && isSelected) return null;
                  return (
                    <div
                      key={slot.id || idx}
                      onPointerDown={(e) => {
                        if (tool === 'bend') {
                          e.stopPropagation();
                          setSelectedIdx(idx);
                          return;
                        }
                        handleSlotPointerDown(e, idx, 'move');
                      }}
                      style={{
                        left: `${slot.x * 100}%`,
                        top: `${slot.y * 100}%`,
                        width: `${slot.w * 100}%`,
                        height: `${slot.h * 100}%`,
                        transform: `rotate(${slot.rotation || 0}deg)`,
                      }}
                      className={`absolute rounded-md flex items-center justify-center transition-colors ${
                        tool === 'select'
                          ? 'cursor-move'
                          : tool === 'bend'
                          ? 'cursor-pointer opacity-75'
                          : 'pointer-events-none opacity-60'
                      } ${
                        hasCustomPoly
                          ? 'border border-dashed border-[#10B981]/40 bg-transparent z-10'
                          : isSuspected
                          ? 'border-2 border-dashed border-[#F59E0B] bg-[#F59E0B]/18'
                          : isSelected
                          ? 'border-2 border-[#10B981] bg-[#10B981]/22 ring-2 ring-white/85 z-20'
                          : 'border-2 border-[#10B981]/85 bg-[#10B981]/12 hover:bg-[#10B981]/20 z-10'
                      }`}
                    >
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white shadow-xs pointer-events-none ${
                          isSuspected ? 'bg-[#D97706]' : 'bg-[#059669]'
                        }`}
                      >
                        #{idx + 1}
                      </span>

                      {tool === 'select' && (
                        <>
                          <div
                            onPointerDown={(e) => handleSlotPointerDown(e, idx, 'nw')}
                            className="absolute -top-1.5 -left-1.5 h-3.5 w-3.5 rounded-full bg-white border-2 border-[#059669] shadow-sm cursor-nwse-resize"
                          />
                          <div
                            onPointerDown={(e) => handleSlotPointerDown(e, idx, 'ne')}
                            className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-white border-2 border-[#059669] shadow-sm cursor-nesw-resize"
                          />
                          <div
                            onPointerDown={(e) => handleSlotPointerDown(e, idx, 'sw')}
                            className="absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 rounded-full bg-white border-2 border-[#059669] shadow-sm cursor-nesw-resize"
                          />
                          <div
                            onPointerDown={(e) => handleSlotPointerDown(e, idx, 'se')}
                            className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-white border-2 border-[#059669] shadow-sm cursor-nwse-resize"
                          />
                        </>
                      )}
                    </div>
                  );
                })}

                {/* Drag-to-Draw Draft */}
                {drawDraft && (
                  <div
                    style={{
                      left: `${drawDraft.x * 100}%`,
                      top: `${drawDraft.y * 100}%`,
                      width: `${drawDraft.w * 100}%`,
                      height: `${drawDraft.h * 100}%`,
                    }}
                    className="absolute border-2 border-dashed border-[#DB5492] bg-[#EC72A8]/20 rounded-md pointer-events-none z-30"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Dual-Tab Inspector (Vùng ảnh & Thông tin | Chỉnh ảnh Photoshop) */}
        <div className="space-y-3.5">
          {/* Inspector Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/14">
            <button
              type="button"
              onClick={() => setInspectorTab('slots')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-bold cursor-pointer ${
                inspectorTab === 'slots' ? 'lavender-pill-active text-white' : 'text-[#855F73]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Vùng ảnh ({slots.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('photoshop')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-bold cursor-pointer ${
                inspectorTab === 'photoshop' ? 'lavender-pill-active text-white' : 'text-[#855F73]'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Photoshop</span>
            </button>
          </div>

          {inspectorTab === 'slots' ? (
            <>
              {/* Metadata */}
              <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/14 p-4 space-y-2.5">
                <div className="text-[12px] font-extrabold text-[#3D2232]">Thông tin khung ảnh</div>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tên khung ảnh..."
                  className="w-full rounded-xl bg-white border border-[#EC72A8]/18 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Chú thích (tùy chọn)"
                    className="w-full rounded-xl bg-white border border-[#EC72A8]/18 px-3 py-1.5 text-[12px] outline-none"
                  />
                  <input
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Nhãn (Hot/Cute)"
                    className="w-full rounded-xl bg-white border border-[#EC72A8]/18 px-3 py-1.5 text-[12px] outline-none"
                  />
                </div>
              </div>

              {/* Cutout Mode & Tolerance */}
              <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/14 p-4 space-y-2.5">
                <label className="block text-[11.5px] font-bold text-[#3D2232]">
                  Chế độ đục lỗ trong suốt
                </label>
                <select
                  value={cutoutMode}
                  onChange={(e) => setCutoutMode(e.target.value as CutoutMode)}
                  className="w-full rounded-xl bg-white border border-[#EC72A8]/18 px-3 py-2 text-[11.5px] font-semibold text-[#3D2232] outline-none"
                >
                  <option value="chroma-neutral">Giữ sticker màu (Xóa caro / trắng-xám)</option>
                  <option value="full-rect">Đục sạch toàn bộ ô chữ nhật</option>
                  <option value="native-alpha">Giữ nguyên PNG trong suốt gốc</option>
                </select>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <div className="flex justify-between text-[10.5px] text-[#665D80]">
                      <span>Tolerance</span>
                      <strong className="text-[#C94280]">{tolerance}</strong>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={60}
                      value={tolerance}
                      onChange={(e) => setTolerance(Number(e.target.value))}
                      className="w-full accent-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10.5px] text-[#665D80]">
                      <span>Mép mượt</span>
                      <strong className="text-[#C94280]">{featherPx}px</strong>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={3}
                      value={featherPx}
                      onChange={(e) => setFeatherPx(Number(e.target.value))}
                      className="w-full accent-[#EC72A8]"
                    />
                  </div>
                </div>
              </div>

              {/* Slots List + Selected Slot Sliders */}
              <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/14 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[12px] font-extrabold text-[#3D2232]">
                  <span>Danh sách vùng ảnh ({slots.length})</span>
                  <span className="text-[10.5px] font-semibold text-[#EC72A8]">{ratioLabel}</span>
                </div>

                <div className="space-y-1.5 max-h-[155px] overflow-y-auto pr-1">
                  {slots.map((s, idx) => (
                    <div
                      key={s.id || idx}
                      onClick={() => setSelectedIdx(idx)}
                      className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11.5px] border cursor-pointer ${
                        idx === selectedIdx
                          ? 'bg-[#FFEAF3] border-[#EC72A8]/40 text-[#4B3A8C]'
                          : 'bg-white border-[#EC72A8]/12 text-[#7A5468]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white ${
                            s.confidence === 'suspected' ? 'bg-[#D97706]' : 'bg-[#10B981]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="font-bold truncate">
                          {Math.round(s.w * 100)}%×{Math.round(s.h * 100)}%
                          {s.rotation ? ` (${s.rotation}°)` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {s.confidence === 'suspected' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              pushHistory(
                                slots.map((it, i) =>
                                  i === idx ? { ...it, confidence: 'high' as const } : it
                                ),
                                workingImageUrl
                              );
                            }}
                            className="p-1 text-[#158058] cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSlotOrder(idx, -1);
                          }}
                          disabled={idx === 0}
                          className="p-1 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSlotOrder(idx, 1);
                          }}
                          disabled={idx === slots.length - 1}
                          className="p-1 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSlot(idx);
                          }}
                          className="p-1 text-[#D4447D] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {activeSlot && (
                  <div className="pt-2 border-t border-[#EC72A8]/12 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#4B3A8C]">
                        Góc xoay ô #{selectedIdx + 1}: {activeSlot.rotation || 0}°
                      </span>
                      <button
                        type="button"
                        onClick={() => updateSelectedSlot({ rotation: 0 })}
                        className="text-[#DB5492] font-semibold hover:underline cursor-pointer"
                      >
                        Đặt 0°
                      </button>
                    </div>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      value={activeSlot.rotation || 0}
                      onChange={(e) =>
                        updateSelectedSlot({ rotation: Number(e.target.value) }, false)
                      }
                      onPointerUp={() => pushHistory(slots, workingImageUrl)}
                      className="w-full accent-[#EC72A8]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between text-[10px] text-[#665D80]">
                          <span>Rộng</span>
                          <strong>{Math.round(activeSlot.w * 100)}%</strong>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={100}
                          value={Math.round(activeSlot.w * 100)}
                          onChange={(e) =>
                            updateSelectedSlot({ w: Number(e.target.value) / 100 }, false)
                          }
                          onPointerUp={() => pushHistory(slots, workingImageUrl)}
                          className="w-full accent-[#10B981]"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-[#665D80]">
                          <span>Cao</span>
                          <strong>{Math.round(activeSlot.h * 100)}%</strong>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={100}
                          value={Math.round(activeSlot.h * 100)}
                          onChange={(e) =>
                            updateSelectedSlot({ h: Number(e.target.value) / 100 }, false)
                          }
                          onPointerUp={() => pushHistory(slots, workingImageUrl)}
                          className="w-full accent-[#10B981]"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-[#665D80]">
                          <span>X</span>
                          <strong>{Math.round(activeSlot.x * 100)}%</strong>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={95}
                          value={Math.max(0, Math.min(95, Math.round(activeSlot.x * 100)))}
                          onChange={(e) =>
                            updateSelectedSlot({ x: Number(e.target.value) / 100 }, false)
                          }
                          onPointerUp={() => pushHistory(slots, workingImageUrl)}
                          className="w-full accent-[#EC72A8]"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-[#665D80]">
                          <span>Y</span>
                          <strong>{Math.round(activeSlot.y * 100)}%</strong>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={95}
                          value={Math.max(0, Math.min(95, Math.round(activeSlot.y * 100)))}
                          onChange={(e) =>
                            updateSelectedSlot({ y: Number(e.target.value) / 100 }, false)
                          }
                          onPointerUp={() => pushHistory(slots, workingImageUrl)}
                          className="w-full accent-[#EC72A8]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* PHOTOSHOP IMAGE EDITING INSPECTOR TAB */
            <div className="space-y-3.5">
              {/* Transform Tools */}
              <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/14 p-4 space-y-2.5">
                <div className="text-[12.5px] font-extrabold text-[#3D2232]">
                  Biến đổi hình ảnh
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!workingImageUrl || busy}
                    onClick={() => handleTransform('rotate90')}
                    className="flex flex-col items-center gap-1 rounded-xl bg-white hover:bg-[#FFEAF3] border border-[#EC72A8]/16 py-2.5 text-[11px] font-bold text-[#4B3A8C] cursor-pointer disabled:opacity-40"
                  >
                    <RotateCw className="h-4 w-4 text-[#EC72A8]" />
                    <span>Xoay 90°</span>
                  </button>
                  <button
                    type="button"
                    disabled={!workingImageUrl || busy}
                    onClick={() => handleTransform('flipH')}
                    className="flex flex-col items-center gap-1 rounded-xl bg-white hover:bg-[#FFEAF3] border border-[#EC72A8]/16 py-2.5 text-[11px] font-bold text-[#4B3A8C] cursor-pointer disabled:opacity-40"
                  >
                    <FlipHorizontal2 className="h-4 w-4 text-[#EC72A8]" />
                    <span>Lật ngang</span>
                  </button>
                  <button
                    type="button"
                    disabled={!workingImageUrl || busy}
                    onClick={() => handleTransform('flipV')}
                    className="flex flex-col items-center gap-1 rounded-xl bg-white hover:bg-[#FFEAF3] border border-[#EC72A8]/16 py-2.5 text-[11px] font-bold text-[#4B3A8C] cursor-pointer disabled:opacity-40"
                  >
                    <FlipVertical2 className="h-4 w-4 text-[#EC72A8]" />
                    <span>Lật dọc</span>
                  </button>
                </div>
              </div>

              {/* Color Adjustments */}
              <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/14 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-extrabold text-[#3D2232]">
                    Chỉnh màu khung ảnh
                  </span>
                  <button
                    type="button"
                    onClick={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                    className="text-[11px] font-semibold text-[#DB5492] hover:underline cursor-pointer"
                  >
                    Đặt lại
                  </button>
                </div>

                {[
                  { key: 'brightness' as const, label: 'Độ sáng', min: 50, max: 150, unit: '%' },
                  { key: 'contrast' as const, label: 'Tương phản', min: 50, max: 150, unit: '%' },
                  { key: 'saturation' as const, label: 'Bão hòa màu', min: 0, max: 200, unit: '%' },
                  { key: 'hue' as const, label: 'Tông màu (Hue)', min: -180, max: 180, unit: '°' },
                ].map((ctrl) => (
                  <div key={ctrl.key}>
                    <div className="flex justify-between text-[11px] text-[#665D80] mb-0.5">
                      <span>{ctrl.label}</span>
                      <strong className="text-[#C94280]">
                        {adjustments[ctrl.key]}
                        {ctrl.unit}
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={adjustments[ctrl.key]}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          [ctrl.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#EC72A8] cursor-pointer"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  disabled={!workingImageUrl || !isAdjusted || busy}
                  onClick={handleApplyColorAdjustments}
                  className="w-full rounded-xl lavender-gradient py-2 text-[12px] font-bold text-white shadow-xs cursor-pointer disabled:opacity-40"
                >
                  Áp dụng chỉnh màu vào khung
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Composed Preview Modal */}
      {previewOpen && previewDataUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2232]/45 backdrop-blur-sm">
          <div className="relative max-w-2xl w-full rounded-[28px] bg-white p-5 shadow-2xl border border-[#EC72A8]/20 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-[15px] font-extrabold text-[#3D2232]">
                Xem trước kết quả ghép ảnh thực tế ({slots.length} vùng ảnh)
              </h4>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-xl bg-[#FFF2F7] text-[#665D80] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="flex justify-center rounded-2xl bg-[#F6F2FD] p-4 max-h-[70vh] overflow-auto">
              <img
                src={previewDataUrl}
                alt="Composed preview"
                className="max-h-[62vh] w-auto rounded-xl shadow-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
