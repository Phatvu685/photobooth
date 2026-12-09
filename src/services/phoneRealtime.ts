import type { RealtimeChannel } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type PhoneBridgeRole = 'host' | 'phone';

export interface PhoneBridgeSignal {
  from: PhoneBridgeRole;
  type:
    | 'hello'
    | 'offer'
    | 'answer'
    | 'ice'
    | 'capture-request'
    | 'photo-captured'
    | 'photo-upgrade'
    | 'preview-frame'
    | 'set-zoom'
    | 'studio-meta';
  payload?: unknown;
  ts: number;
}

export interface PhoneRoomConnection {
  send: (type: PhoneBridgeSignal['type'], payload?: unknown) => Promise<void>;
  close: () => void;
  transport: 'supabase-realtime' | 'local-http';
}

export const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    // Public OpenRelay TURN servers so iPhone 5G/4G <-> PC Wi-Fi connects directly at Full HD WebRTC!
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 4,
};

/**
 * Inject high-bitrate hint into WebRTC SDP so iOS Safari & Chrome lock at crisp Full HD instead of 480p.
 */
export function boostSdpBitrate(sdp: string, kbps = 8000): string {
  if (!sdp || sdp.includes('b=AS:')) return sdp;
  return sdp.replace(/(m=video [^\r\n]+\r\n)/, `$1b=AS:${kbps}\r\nb=TIAS:${kbps * 1000}\r\n`);
}

/**
 * Subscribe to a Phone <-> Studio pairing room.
 * - Uses Supabase Realtime Broadcast when configured (works on Vercel & anywhere over 4G/Wi-Fi!).
 * - Falls back to local Vite dev /api/phone-bridge HTTP polling when offline/unconfigured.
 */
export function connectPhoneRoom(
  roomId: string,
  role: PhoneBridgeRole,
  onSignal: (msg: PhoneBridgeSignal) => void
): PhoneRoomConnection {
  const safeRoom = roomId.trim() || 'LB-STUDIO';

  if (supabase && isSupabaseConfigured) {
    let channel: RealtimeChannel | null = supabase.channel(`lumibooth-cam-${safeRoom}`, {
      config: {
        broadcast: { self: false, ack: true },
      },
    });
    let subscribed = false;
    const pendingQueue: PhoneBridgeSignal[] = [];

    const flushQueue = async () => {
      if (!channel || !subscribed) return;
      while (pendingQueue.length > 0 && channel && subscribed) {
        const nextMsg = pendingQueue.shift();
        if (!nextMsg) break;
        try {
          await channel.send({
            type: 'broadcast',
            event: 'signal',
            payload: nextMsg,
          });
        } catch {
          // ignore transient network error
        }
      }
    };

    channel
      .on('broadcast', { event: 'signal' }, ({ payload }) => {
        const msg = payload as PhoneBridgeSignal | undefined;
        if (!msg || msg.from === role) return;
        onSignal(msg);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          subscribed = true;
          void flushQueue();
        }
      });

    return {
      transport: 'supabase-realtime',
      send: async (type, payload = null) => {
        if (!channel) return;
        const msg: PhoneBridgeSignal = { from: role, type, payload, ts: Date.now() };
        if (!subscribed) {
          pendingQueue.push(msg);
          if (pendingQueue.length > 20) pendingQueue.shift();
          return;
        }
        try {
          await channel.send({
            type: 'broadcast',
            event: 'signal',
            payload: msg,
          });
        } catch {
          // ignore transient network error
        }
      },
      close: () => {
        subscribed = false;
        pendingQueue.length = 0;
        if (channel && supabase) {
          void supabase.removeChannel(channel);
          channel = null;
        }
      },
    };
  }

  // Fallback: local Vite dev HTTP bridge
  let lastId = 0;
  let stopped = false;
  let inFlight = false;

  const timer = window.setInterval(async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const resp = await fetch(
        `/api/phone-bridge/poll?room=${encodeURIComponent(safeRoom)}&role=${role}&since=${lastId}`
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          messages?: (PhoneBridgeSignal & { id: number })[];
          lastId?: number;
        };
        if (typeof data.lastId === 'number') lastId = data.lastId;
        for (const m of data.messages || []) {
          onSignal(m);
        }
      }
    } catch {
      // ignore
    } finally {
      inFlight = false;
    }
  }, 450);

  return {
    transport: 'local-http',
    send: async (type, payload = null) => {
      try {
        await fetch(`/api/phone-bridge/signal?room=${encodeURIComponent(safeRoom)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: role, type, payload }),
        });
      } catch {
        // ignore
      }
    },
    close: () => {
      stopped = true;
      window.clearInterval(timer);
    },
  };
}
