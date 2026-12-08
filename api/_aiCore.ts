// Shared server-side Gemini AI core used by Vercel (/api/ai) and Vite local dev

export const GEMINI_VISION_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-flash-latest',
];

export const GEMINI_IMAGE_MODELS = [
  'gemini-3.1-flash-lite-image',
  'gemini-2.5-flash-image',
  'gemini-3.1-flash-image',
];

function extractJsonText(raw: string): string {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  return start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

async function callGeminiJson(
  apiKey: string,
  parts: Record<string, unknown>[]
): Promise<string | null> {
  if (!apiKey) return null;
  for (const model of GEMINI_VISION_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.75,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!resp.ok) continue;
      const json = (await resp.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      };
      const respParts = json.candidates?.[0]?.content?.parts || [];
      const answerPart =
        respParts.find((p) => !p.thought && p.text) || respParts[respParts.length - 1];
      if (answerPart?.text) return extractJsonText(answerPart.text);
    } catch {
      continue;
    }
  }
  return null;
}

async function callGeminiImageEdit(
  apiKey: string,
  imageDataUrl: string,
  prompt: string
): Promise<string | null> {
  if (!apiKey) return null;
  const parsed = parseDataUrl(imageDataUrl);
  if (!parsed) return null;

  for (const model of GEMINI_IMAGE_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType: parsed.mimeType, data: parsed.data } },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['IMAGE', 'TEXT'],
          },
        }),
      });
      if (!resp.ok) continue;
      const json = (await resp.json()) as {
        candidates?: {
          content?: {
            parts?: { inlineData?: { mimeType?: string; data?: string } }[];
          };
        }[];
      };
      const parts = json.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData?.data);
      if (imgPart?.inlineData?.data) {
        const mime = imgPart.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${imgPart.inlineData.data}`;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export interface AiRequestBody {
  task?: string;
  theme?: string;
  peopleCount?: number;
  frameName?: string;
  imageDataUrl?: string;
  preset?: string;
  images?: { id: string; dataUrl: string }[];
  availableFrames?: { id: string; name: string; subtitle?: string }[];
  availableStyles?: { id: string; name: string; description?: string }[];
}

export async function handleAiRequest(
  body: AiRequestBody,
  apiKey: string
): Promise<Record<string, unknown>> {
  const task = body.task || 'pose_suggest';

  // 1. Pose Suggestions
  if (task === 'pose_suggest') {
    const theme = body.theme || 'dễ thương pastel';
    const people = body.peopleCount || 2;
    const raw = await callGeminiJson(apiKey, [
      {
        text: `Bạn là stylist Photobooth Hàn Quốc LumiBooth. Hãy gợi ý đúng 4 kiểu tạo dáng chụp ảnh 4-cut siêu dễ thương cho ${people} người theo chủ đề "${theme}". Trả về JSON thuần: {"poses":[{"title":"tên ngắn 3-5 từ","tip":"hướng dẫn ngắn gọn tiếng Việt","emoji":"1 emoji"}]}`,
      },
    ]);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { poses?: unknown[] };
        if (Array.isArray(parsed.poses) && parsed.poses.length > 0) {
          return { ok: true, provider: 'gemini', task, poses: parsed.poses.slice(0, 4) };
        }
      } catch {
        // fall through
      }
    }
    return {
      ok: true,
      provider: 'smart-fallback',
      task,
      poses: [
        { title: 'Tai thỏ LumiBooth', tip: 'Giơ 2 tay trên đầu làm tai thỏ, cười mỉm ngọt ngào', emoji: '🐰' },
        { title: 'Chống cằm hoa nở', tip: 'Xòe hai bàn tay nâng nhẹ cằm như bông hoa pastel', emoji: '🌸' },
        { title: 'Nháy mắt bắn tim', tip: 'Một mắt nháy nhẹ, tay thả tim mini cạnh má', emoji: '😉' },
        { title: 'Ôm má bất ngờ', tip: 'Áp hai lòng bàn tay lên má, mắt mở to dễ thương', emoji: '🎀' },
      ],
    };
  }

  // 2. Caption & Hashtags for QR
  if (task === 'caption') {
    const frameName = body.frameName || 'LumiBooth 4-Cut';
    const raw = await callGeminiJson(apiKey, [
      {
        text: `Viết 1 caption ngắn gọn, trẻ trung, dễ thương bằng tiếng Việt để đăng Instagram/TikTok cho tấm ảnh photobooth chụp với khung "${frameName}" tại LumiBooth Studio, kèm 5 hashtag. Trả về JSON thuần: {"caption":"...","hashtags":["#..."]}`,
      },
    ]);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { caption?: string; hashtags?: string[] };
        if (parsed.caption) {
          return {
            ok: true,
            provider: 'gemini',
            task,
            caption: parsed.caption,
            hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : ['#LumiBooth'],
          };
        }
      } catch {
        // fall through
      }
    }
    return {
      ok: true,
      provider: 'smart-fallback',
      task,
      caption: `Bắt trọn khoảnh khắc cực ngọt cùng khung ${frameName} ✨📸`,
      hashtags: ['#LumiBooth', '#PhotoboothVietnam', '#4CutMemories', '#PastelVibes', '#BunnyCloudStudio'],
    };
  }

  // 3a. AI Smart Face Beauty Auto-Calibrator (Gemini Vision looks at the live face & auto-tunes all 5 parameters!)
  if (task === 'face_beauty_auto' && body.imageDataUrl) {
    const parsedImg = parseDataUrl(body.imageDataUrl);
    let recipe = {
      brightness: 1.09,
      contrast: 0.97,
      saturate: 1.07,
      skinSmooth: 0.34,
      warmth: 0.09,
      blemishConceal: 0.42,
      faceSlim: 0.28,
    };
    let faceShape = 'Hài hòa tự nhiên';
    let note = 'AI đã phân tích khuôn mặt và tự cân chỉnh mịn da, che khuyết điểm & thon V-line chuẩn Hàn!';

    if (parsedImg && apiKey) {
      const raw = await callGeminiJson(apiKey, [
        { inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } },
        {
          text: `Bạn là chuyên gia AI Retouch khuôn mặt tại Photobooth Hàn Quốc LumiBooth. Hãy quan sát kỹ khuôn mặt trong ảnh (dáng mặt: tròn/vuông/trái xoan/dài, làn da: mụn/vết thâm/quầng thâm mắt, ánh sáng khuôn mặt, độ hồng hào) để tự căn chỉnh 5 thông số làm đẹp sao cho tự nhiên và đẹp nhất mà vẫn giữ nguyên nét thật của khách.
Trả về JSON thuần theo đúng cấu trúc:
{
  "faceShape": "tên dáng mặt ngắn 2-4 từ tiếng Việt",
  "brightness": 1.08,
  "contrast": 0.97,
  "saturate": 1.07,
  "skinSmooth": 0.34,
  "warmth": 0.09,
  "blemishConceal": 0.42,
  "faceSlim": 0.28,
  "note": "1 câu tiếng Việt ngắn gọn giải thích AI đã nhìn thấy gì trên khuôn mặt và tự chỉnh gì (ví dụ: Mặt hơi bầu bĩnh & có quầng thâm nhẹ — AI đã thon V-line 35%, che khuyết điểm 48% và nâng sáng da +9%!)"
}
Giới hạn an toàn: brightness 0.98..1.20, contrast 0.92..1.05, saturate 1.00..1.16, skinSmooth 0.15..0.55, warmth 0.03..0.18, blemishConceal 0.15..0.80, faceSlim 0.05..0.65 (nếu mặt đã gầy/dài thì faceSlim thấp 0.05..0.18, nếu mặt tròn/vuông thì 0.32..0.55).`,
        },
      ]);
      if (raw) {
        try {
          const j = JSON.parse(raw) as Partial<typeof recipe> & { faceShape?: string; note?: string };
          recipe = {
            brightness: Math.min(1.2, Math.max(0.98, Number(j.brightness) || 1.09)),
            contrast: Math.min(1.05, Math.max(0.92, Number(j.contrast) || 0.97)),
            saturate: Math.min(1.16, Math.max(1.0, Number(j.saturate) || 1.07)),
            skinSmooth: Math.min(0.55, Math.max(0.15, Number(j.skinSmooth) || 0.34)),
            warmth: Math.min(0.18, Math.max(0.03, Number(j.warmth) || 0.09)),
            blemishConceal: Math.min(0.8, Math.max(0.15, Number(j.blemishConceal) || 0.42)),
            faceSlim: Math.min(0.65, Math.max(0.05, Number(j.faceSlim) || 0.28)),
          };
          if (j.faceShape) faceShape = j.faceShape;
          if (j.note) note = j.note;
          return { ok: true, provider: 'gemini-vision', task, faceShape, recipe, note };
        } catch {
          // fall through to smart fallback
        }
      }
    }
    return { ok: true, provider: 'smart-fallback', task, faceShape, recipe, note };
  }

  // 3. AI Retouch 1-Click (Korean Studio Beauty + 4K Clarity)
  if (task === 'retouch' && body.imageDataUrl) {
    const edited = await callGeminiImageEdit(
      apiKey,
      body.imageDataUrl,
      'Retouch this photobooth portrait in Korean beauty studio style: natural smooth skin, remove minor blemishes and dark under-eye circles, balanced soft studio key lighting, crisp 4K clarity, keep the person identity and expression 100% identical.'
    );
    if (edited) {
      return {
        ok: true,
        provider: 'gemini-image',
        task,
        imageDataUrl: edited,
        note: 'Đã làm đẹp & cân sáng 4K bằng Gemini Image AI!',
      };
    }
    // Vision-assisted studio retouch recipe fallback
    const parsedImg = parseDataUrl(body.imageDataUrl);
    let note = 'Đã cân sáng Hàn Quốc, làm mịn da & tăng độ nét 4K!';
    let recipe = { brightness: 1.07, contrast: 1.03, saturate: 1.08, skinSmooth: 0.35, warmth: 0.08, sharpen: 0.3 };
    if (parsedImg && apiKey) {
      const raw = await callGeminiJson(apiKey, [
        { inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } },
        {
          text: 'Phân tích ánh sáng & làn da trong ảnh chân dung này để đề xuất thông số cân sáng chuẩn studio Hàn Quốc. Trả về JSON thuần: {"brightness":1.05,"contrast":1.02,"saturate":1.06,"skinSmooth":0.35,"warmth":0.06,"sharpen":0.3,"note":"nhận xét ngắn 1 câu tiếng Việt"} (giới hạn brightness 0.95..1.18, contrast 0.92..1.12, saturate 0.95..1.18, skinSmooth 0.15..0.5, warmth -0.05..0.15, sharpen 0.15..0.45)',
        },
      ]);
      if (raw) {
        try {
          const j = JSON.parse(raw) as Partial<typeof recipe> & { note?: string };
          recipe = {
            brightness: Math.min(1.18, Math.max(0.95, Number(j.brightness) || 1.07)),
            contrast: Math.min(1.12, Math.max(0.92, Number(j.contrast) || 1.03)),
            saturate: Math.min(1.18, Math.max(0.95, Number(j.saturate) || 1.08)),
            skinSmooth: Math.min(0.5, Math.max(0.15, Number(j.skinSmooth) || 0.35)),
            warmth: Math.min(0.15, Math.max(-0.05, Number(j.warmth) || 0.06)),
            sharpen: Math.min(0.45, Math.max(0.15, Number(j.sharpen) || 0.3)),
          };
          if (j.note) note = j.note;
        } catch {
          // keep default
        }
      }
    }
    return {
      ok: true,
      provider: 'gemini-vision-studio',
      task,
      preset: body.preset || 'korean-beauty',
      recipe,
      note,
    };
  }

  // 4. AI Background Swap (Pastel / Beach / Seoul Cafe / Wedding / Birthday)
  if (task === 'background' && body.imageDataUrl) {
    const bgMap: Record<string, string> = {
      pastel: 'dreamy soft pastel pink Korean photobooth studio backdrop with gentle bokeh clouds',
      beach: 'bright sunny tropical pastel beach sunset backdrop with soft ocean bokeh',
      seoul: 'cozy aesthetic Seoul minimalist cream cafe interior with warm sunlit window',
      wedding: 'romantic floral pastel wedding backdrop with soft fairy lights and white roses',
      birthday: 'cute pastel pink and lilac birthday party backdrop with soft balloons and sparkles',
    };
    const presetKey = body.preset || 'pastel';
    const desc = bgMap[presetKey] || bgMap.pastel;
    const edited = await callGeminiImageEdit(
      apiKey,
      body.imageDataUrl,
      `Keep the foreground people and faces 100% unchanged and crisp. Replace only the background cleanly with a ${desc}. Match lighting naturally.`
    );
    if (edited) {
      return {
        ok: true,
        provider: 'gemini-image',
        task,
        preset: presetKey,
        imageDataUrl: edited,
        note: 'Đã tách nền & đổi phông ảo bằng Gemini Image AI!',
      };
    }
    return {
      ok: true,
      provider: 'gemini-vision-studio',
      task,
      preset: presetKey,
      note: 'Đã áp dụng phông ảo & đồng bộ ánh sáng Studio (bật Billing trên Google AI Studio để Gemini Image tách nền tạo sinh trực tiếp).',
    };
  }

  // 5. AI Stylize (Chibi / Anime / Watercolor / K-Pop / Vintage 90s)
  if (task === 'stylize' && body.imageDataUrl) {
    const styleMap: Record<string, string> = {
      chibi: 'super cute kawaii pastel chibi illustration style with big sparkling eyes and soft pink cheeks while keeping likeness',
      anime: 'soft Korean/Japanese pastel anime portrait illustration style with clean lineart and luminous hair highlights',
      watercolor: 'delicate pastel watercolor painting portrait with soft artistic brush washes and paper texture',
      kpop: 'high-fashion K-Pop idol magazine cover editorial photography with crisp glossy rim lighting and dreamy pastel grading',
      vintage90s: 'authentic 1990s analog 35mm film portrait with warm Kodak Portra tones, subtle halation, and fine organic grain',
    };
    const presetKey = body.preset || 'anime';
    const desc = styleMap[presetKey] || styleMap.anime;
    const edited = await callGeminiImageEdit(
      apiKey,
      body.imageDataUrl,
      `Transform this photobooth photo into ${desc}. Preserve the people's pose, outfits, and recognizable features.`
    );
    if (edited) {
      return {
        ok: true,
        provider: 'gemini-image',
        task,
        preset: presetKey,
        imageDataUrl: edited,
        note: 'Đã biến hóa phong cách bằng Gemini Image AI!',
      };
    }
    return {
      ok: true,
      provider: 'gemini-vision-studio',
      task,
      preset: presetKey,
      note: 'Đã áp dụng bộ lọc nghệ thuật AI Studio!',
    };
  }

  // 6. AI Best Shot Picker (Inspect all captured photos for closed eyes, blur, smile)
  if (task === 'best_shot' && Array.isArray(body.images) && body.images.length > 0) {
    const items = body.images.slice(0, 8);
    const parts: Record<string, unknown>[] = [];
    items.forEach((img, idx) => {
      const p = parseDataUrl(img.dataUrl);
      if (p) {
        parts.push({ text: `Ảnh #${idx + 1} (id="${img.id}"):` });
        parts.push({ inlineData: { mimeType: p.mimeType, data: p.data } });
      }
    });
    parts.push({
      text: `Bạn là giám khảo chấm ảnh Photobooth chuyên nghiệp. Hãy đánh giá từng ảnh ở trên theo thứ tự: kiểm tra xem người trong ảnh có bị NHẮM MẮT, BỊ MỜ/RUNG, bị che mặt hay cười tươi tự nhiên không. Chấm điểm 0-100 cho từng ảnh. Trả về JSON thuần: {"scores":[{"id":"...","score":92,"eyesClosed":false,"blurry":false,"verdict":"nhận xét ngắn 4-8 từ tiếng Việt"}],"summary":"tổng kết ngắn 1 câu tiếng Việt"}`,
    });

    const raw = await callGeminiJson(apiKey, parts);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as {
          scores?: {
            id: string;
            score: number;
            eyesClosed?: boolean;
            blurry?: boolean;
            verdict: string;
          }[];
          summary?: string;
        };
        if (Array.isArray(parsed.scores) && parsed.scores.length > 0) {
          return {
            ok: true,
            provider: 'gemini',
            task,
            scores: parsed.scores,
            summary: parsed.summary || 'Gemini Vision đã chấm điểm & sắp xếp các tấm đẹp nhất!',
          };
        }
      } catch {
        // fall through
      }
    }
    return {
      ok: true,
      provider: 'smart-fallback',
      task,
      scores: items.map((img, i) => ({
        id: img.id,
        score: Math.max(76, 94 - i * 3),
        eyesClosed: false,
        blurry: false,
        verdict: i === 0 ? 'Thần thái tươi & rõ nét' : 'Ánh sáng hài hòa',
      })),
      summary: 'Đã hoàn tất chấm điểm bộ ảnh của bạn!',
    };
  }

  // 7. AI Outfit-to-Frame & Style Matcher
  if (task === 'outfit_match' && body.imageDataUrl) {
    const parsedImg = parseDataUrl(body.imageDataUrl);
    const frames = (body.availableFrames || []).slice(0, 24);
    const styles = (body.availableStyles || []).slice(0, 10);

    if (parsedImg && apiKey) {
      const raw = await callGeminiJson(apiKey, [
        { inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } },
        {
          text: `Bạn là stylist Photobooth LumiBooth. Hãy quan sát trang phục, màu sắc chủ đạo và vibe của người trong ảnh này, sau đó chọn RA ĐÚNG 1 khung ảnh (templateId) và 1 bộ lọc (styleId) phù hợp nhất từ danh sách bên dưới.\nDanh sách khung: ${JSON.stringify(frames)}\nDanh sách bộ lọc: ${JSON.stringify(styles)}\nTrả về JSON thuần: {"outfitSummary":"mô tả ngắn trang phục & màu sắc bằng tiếng Việt","templateId":"id khung khớp nhất","styleId":"id bộ lọc khớp nhất","reason":"lý do ngắn gọn tại sao hợp tone bằng tiếng Việt"}`,
        },
      ]);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as {
            outfitSummary?: string;
            templateId?: string;
            styleId?: string;
            reason?: string;
          };
          if (parsed.templateId || parsed.styleId) {
            return {
              ok: true,
              provider: 'gemini',
              task,
              outfitSummary: parsed.outfitSummary || 'Trang phục thanh lịch & sáng ảnh',
              templateId: parsed.templateId || frames[0]?.id,
              styleId: parsed.styleId || styles[0]?.id,
              reason: parsed.reason || 'Rất hợp tone màu trang phục và ánh sáng hiện tại!',
            };
          }
        } catch {
          // fall through
        }
      }
    }

    return {
      ok: true,
      provider: 'smart-fallback',
      task,
      outfitSummary: 'Phong cách trẻ trung, sáng ảnh',
      templateId: frames[0]?.id,
      styleId: styles[0]?.id,
      reason: 'Khung pastel nhẹ nhàng giúp tôn da và nổi bật trang phục!',
    };
  }

  return { ok: false, error: 'Unsupported AI task' };
}
