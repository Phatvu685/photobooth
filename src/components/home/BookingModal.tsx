import React, { useState } from 'react';
import { Calendar, CheckCircle2, Heart, Sparkles, X } from 'lucide-react';
import { createBookingRecord } from '../../services/backend';

interface BookingModalProps {
  open: boolean;
  onClose: () => void;
  onGoStudio: () => void;
}

const EVENT_TYPES = [
  'Chụp tại Studio',
  'Tiệc cưới / Pre-Wedding',
  'Tiệc sinh nhật',
  'Sự kiện doanh nghiệp',
];

export const BookingModal: React.FC<BookingModalProps> = ({ open, onClose, onGoStudio }) => {
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [eventType, setEventType] = useState(EVENT_TYPES[0]);
  const [eventDate, setEventDate] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !contact.trim()) return;
    await createBookingRecord({
      fullName: fullName.trim(),
      contact: contact.trim(),
      eventType,
      eventDate: eventDate || 'Chưa chọn ngày',
      note: note.trim(),
    });
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setFullName('');
    setContact('');
    setEventDate('');
    setNote('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#39253F]/45 backdrop-blur-md">
      <div className="relative w-full max-w-[520px] rounded-[32px] bg-white border border-[#EC65A9]/20 shadow-[0_32px_80px_-20px_rgba(236,101,169,0.4)] overflow-hidden">
        {/* Pastel ambient glow */}
        <div className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-[#F9D8EA]/60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-44 w-44 rounded-full bg-[#DCCBFA]/45 blur-3xl" />

        <div className="relative flex items-center justify-between px-6 py-4 border-b border-[#EC65A9]/12 bg-gradient-to-r from-[#FFF0F7] via-white to-[#F7F1FF]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl lavender-gradient text-white shadow-sm">
              <Calendar className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-[16px] font-extrabold text-[#39253F]">
                Đặt lịch LumiBooth
              </h2>
              <p className="text-[11.5px] text-[#8F6A7E]">
                Chọn thời gian &amp; concept phù hợp cho sự kiện của bạn
              </p>
            </div>
          </div>
          <button
            onClick={handleResetAndClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF0F7] text-[#8F6A7E] hover:bg-[#F9D8EA] hover:text-[#39253F] transition-colors cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="relative p-6">
          {submitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF0F7] border border-[#EC65A9]/25 text-[#EC65A9]">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-[18px] font-extrabold text-[#39253F]">
                  Đã ghi nhận lịch hẹn của bạn!
                </h3>
                <p className="text-[13px] text-[#7A5468] max-w-sm mx-auto leading-relaxed">
                  Cảm ơn <strong>{fullName}</strong> đã chọn LumiBooth cho{' '}
                  <strong>{eventType}</strong>. Đội ngũ Studio sẽ liên hệ xác nhận sớm nhất!
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  onClick={() => {
                    handleResetAndClose();
                    onGoStudio();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full lavender-gradient px-5 py-2.5 text-[13px] font-bold text-white shadow-sm cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Trải nghiệm Studio ngay</span>
                </button>
                <button
                  onClick={handleResetAndClose}
                  className="rounded-full bg-[#FFF0F7] hover:bg-[#F9D8EA] px-5 py-2.5 text-[13px] font-semibold text-[#58316B] cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-[#58316B]">Họ và tên *</label>
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="VD: Nguyễn Thảo Vy"
                    className="w-full rounded-2xl border border-[#EC65A9]/22 bg-[#FFF9FC] px-3.5 py-2.5 text-[13px] text-[#39253F] outline-none focus:border-[#EC65A9] focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-[#58316B]">
                    Số điện thoại / Zalo *
                  </label>
                  <input
                    required
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Nhập SĐT hoặc Zalo"
                    className="w-full rounded-2xl border border-[#EC65A9]/22 bg-[#FFF9FC] px-3.5 py-2.5 text-[13px] text-[#39253F] outline-none focus:border-[#EC65A9] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-[#58316B]">Dịch vụ / Sự kiện</label>
                <div className="grid grid-cols-2 gap-2">
                  {EVENT_TYPES.map((type) => {
                    const active = eventType === type;
                    return (
                      <button
                        type="button"
                        key={type}
                        onClick={() => setEventType(type)}
                        className={`rounded-2xl px-3 py-2 text-[12px] font-bold border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#FFF0F7] border-[#EC65A9] text-[#C94280] shadow-2xs'
                            : 'bg-white border-[#EC65A9]/16 text-[#7A5468] hover:bg-[#FFF9FC]'
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-[#58316B]">Ngày dự kiến</label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-2xl border border-[#EC65A9]/22 bg-[#FFF9FC] px-3.5 py-2.5 text-[13px] text-[#39253F] outline-none focus:border-[#EC65A9] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-[#58316B]">
                  Ghi chú concept mong muốn
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Tone hồng pastel, khung 4-cut, cần hỗ trợ in ảnh tại tiệc..."
                  className="w-full rounded-2xl border border-[#EC65A9]/22 bg-[#FFF9FC] px-3.5 py-2 text-[13px] text-[#39253F] outline-none focus:border-[#EC65A9] focus:bg-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="rounded-full bg-[#FFF0F7] hover:bg-[#F9D8EA] px-4 py-2.5 text-[12.5px] font-semibold text-[#58316B] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full lavender-gradient px-6 py-2.5 text-[13px] font-bold text-white shadow-md shadow-[#EC65A9]/30 hover:opacity-95 cursor-pointer"
                >
                  <Heart className="h-3.5 w-3.5 fill-white" />
                  <span>Xác nhận đặt lịch</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
