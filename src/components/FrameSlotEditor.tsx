import React, { useRef, useState } from 'react';
import {
  Copy,
  Move,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { FrameSlotRect } from '../types/studio';

interface FrameSlotEditorProps {
  imageUrl: string;
  aspectRatio: number; // width / height
  slots: FrameSlotRect[];
  onChangeSlots: (slots: FrameSlotRect[]) => void;
}

export const FrameSlotEditor: React.FC<FrameSlotEditorProps> = ({
  imageUrl,
  aspectRatio,
  slots,
  onChangeSlots,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const safeSelectedIdx = slots.length > 0 ? Math.min(selectedIdx, slots.length - 1) : -1;
  const activeSlot = safeSelectedIdx >= 0 ? slots[safeSelectedIdx] : null;

  const updateSlot = (idx: number, patch: Partial<FrameSlotRect>) => {
    onChangeSlots(slots.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const startDrag = (
    e: React.PointerEvent,
    idx: number,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedIdx(idx);

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...slots[idx] };

    const handleMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;

      if (mode === 'move') {
        const nx = Math.max(-0.05, Math.min(1 - orig.w + 0.05, orig.x + dx));
        const ny = Math.max(-0.05, Math.min(1 - orig.h + 0.05, orig.y + dy));
        onChangeSlots(
          slots.map((s, i) => (i === idx ? { ...s, x: nx, y: ny } : s))
        );
      } else {
        const nw = Math.max(0.08, Math.min(1 - orig.x + 0.05, orig.w + dx));
        const nh = Math.max(0.06, Math.min(1 - orig.y + 0.05, orig.h + dy));
        onChangeSlots(
          slots.map((s, i) => (i === idx ? { ...s, w: nw, h: nh } : s))
        );
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const addSlot = () => {
    const offset = (slots.length % 4) * 0.05;
    const next: FrameSlotRect = {
      x: Math.min(0.6, 0.16 + offset),
      y: Math.min(0.65, 0.16 + offset),
      w: 0.36,
      h: 0.24,
      rotation: 0,
    };
    onChangeSlots([...slots, next]);
    setSelectedIdx(slots.length);
  };

  const duplicateSelected = () => {
    if (!activeSlot) return;
    const copy: FrameSlotRect = {
      ...activeSlot,
      x: Math.min(0.75, activeSlot.x + 0.04),
      y: Math.min(0.75, activeSlot.y + 0.04),
    };
    onChangeSlots([...slots, copy]);
    setSelectedIdx(slots.length);
  };

  const deleteSelected = () => {
    if (safeSelectedIdx < 0) return;
    const next = slots.filter((_, i) => i !== safeSelectedIdx);
    onChangeSlots(next);
    setSelectedIdx(Math.max(0, safeSelectedIdx - 1));
  };

  return (
    <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/18 p-4 space-y-3.5">
      {/* Header & Quick Add */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[12.5px] font-extrabold text-[#3D2232] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#EC72A8]" />
            <span>Căn chỉnh vị trí ô ảnh trên khung ({slots.length} ô)</span>
          </div>
          <p className="text-[11px] text-[#916C80]">
            Kéo thả ô tím để khớp vào từng cửa sổ khung ảnh • Kéo góc dưới phải để co giãn • Xoay góc nếu khung nghiêng
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={addSlot}
            className="inline-flex items-center gap-1 rounded-xl lavender-gradient px-3 py-1.5 text-[11.5px] font-bold text-white shadow-xs cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm ô ảnh</span>
          </button>
          {activeSlot && (
            <>
              <button
                type="button"
                onClick={duplicateSelected}
                className="inline-flex items-center gap-1 rounded-xl bg-white hover:bg-[#FFEAF3] border border-[#EC72A8]/18 px-2.5 py-1.5 text-[11.5px] font-semibold text-[#C94280] cursor-pointer"
                title="Nhân bản ô đang chọn"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Nhân bản</span>
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                className="p-1.5 rounded-xl bg-[#FFF0F5] hover:bg-[#FFE0EC] text-[#D4447D] cursor-pointer"
                title="Xóa ô đang chọn"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Interactive Canvas Workspace + Selected Slot Fine Controls */}
      <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-4 items-start">
        {/* Interactive Frame Surface */}
        <div className="flex justify-center">
          <div
            ref={containerRef}
            style={{
              aspectRatio: `${aspectRatio}`,
              width: aspectRatio > 1 ? '320px' : '230px',
            }}
            className="relative rounded-2xl overflow-hidden border-2 border-[#C7B7FA] bg-white shadow-md select-none touch-none"
          >
            <img
              src={imageUrl}
              alt="Frame editor canvas"
              draggable={false}
              className="h-full w-full object-fill pointer-events-none select-none"
            />

            {slots.map((slot, idx) => {
              const isSelected = idx === safeSelectedIdx;
              return (
                <div
                  key={idx}
                  onPointerDown={(e) => startDrag(e, idx, 'move')}
                  style={{
                    left: `${slot.x * 100}%`,
                    top: `${slot.y * 100}%`,
                    width: `${slot.w * 100}%`,
                    height: `${slot.h * 100}%`,
                    transform: `rotate(${slot.rotation || 0}deg)`,
                  }}
                  className={`absolute cursor-move flex items-center justify-center rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-[#EC72A8]/35 border-2 border-[#DB5492] ring-2 ring-white/80 z-20'
                      : 'bg-[#F08BB8]/28 border-2 border-dashed border-[#D85A98] hover:bg-[#EC72A8]/30 z-10'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#3D2232]/75 px-2 py-0.5 text-[10px] font-bold text-white pointer-events-none">
                    <Move className="h-2.5 w-2.5" />
                    #{idx + 1}
                  </span>

                  {/* Bottom-right resize handle */}
                  <div
                    onPointerDown={(e) => startDrag(e, idx, 'resize')}
                    className="absolute -bottom-1.5 -right-1.5 h-4 w-4 rounded-full bg-white border-2 border-[#DB5492] shadow-sm cursor-nwse-resize"
                    title="Kéo để đổi kích thước ô"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Controls for Selected Slot */}
        <div className="space-y-3">
          {/* Slot Selector Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {slots.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                  idx === safeSelectedIdx
                    ? 'lavender-pill-active text-white'
                    : 'bg-white border border-[#EC72A8]/16 text-[#835D71] hover:bg-[#FFEAF3]'
                }`}
              >
                Ô #{idx + 1}
              </button>
            ))}
          </div>

          {activeSlot ? (
            <div className="rounded-2xl bg-white border border-[#EC72A8]/14 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#3D2232]">
                  Tinh chỉnh Ô #{safeSelectedIdx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => updateSlot(safeSelectedIdx, { rotation: 0 })}
                  className="text-[11px] font-semibold text-[#DB5492] hover:underline cursor-pointer"
                >
                  Đặt góc 0°
                </button>
              </div>

              {/* Rotation Slider for Tilted Scrapbook / Collage Windows */}
              <div>
                <div className="flex items-center justify-between text-[11.5px] text-[#665D80] mb-1">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <RotateCw className="h-3.5 w-3.5 text-[#EC72A8]" />
                    Góc nghiêng
                  </span>
                  <span className="font-bold text-[#C94280]">{activeSlot.rotation || 0}°</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={25}
                  step={1}
                  value={activeSlot.rotation || 0}
                  onChange={(e) =>
                    updateSlot(safeSelectedIdx, { rotation: Number(e.target.value) })
                  }
                  className="w-full accent-[#EC72A8] cursor-pointer"
                />
              </div>

              {/* Size readout */}
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#916C80]">
                <div className="rounded-xl bg-[#FFF8FB] px-2.5 py-1.5">
                  Rộng: <strong className="text-[#3D2232]">{Math.round(activeSlot.w * 100)}%</strong>
                </div>
                <div className="rounded-xl bg-[#FFF8FB] px-2.5 py-1.5">
                  Cao: <strong className="text-[#3D2232]">{Math.round(activeSlot.h * 100)}%</strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-dashed border-[#C7B7FA] p-4 text-center text-[12px] text-[#916C80]">
              Nhấn <strong>+ Thêm ô ảnh</strong> để đặt các khung ảnh chụp lên hình của bạn.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
