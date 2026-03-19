/**
 * Step 3: Fallback Adapters
 *
 * Learn: Use FallbackAdapter for LLM and TTS to automatically failover
 * to backup providers when the primary fails. Also adds a custom personality.
 * Note: STT FallbackAdapter is available in Python SDK; Node.js uses single STT.
 */

import { inference, llm, tts, voice } from '@livekit/agents';
import * as livekit from '@livekit/agents-plugin-livekit';
import * as silero from '@livekit/agents-plugin-silero';
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';

// This class defines how your AI behaves
class Assistant extends voice.Agent {
  constructor() {
    super({
      instructions:
        'You are an upbeat, slightly sarcastic voice AI for tech support. ' +
        'Help the caller fix issues without rambling, and keep replies under 3 sentences.',
    });
  }
}

export async function createSession(ctx: { room: any; proc: { userData: { vad?: any } } }) {
  const session = new voice.AgentSession({
    stt: new inference.STT({
      model: 'deepgram/nova-3',
      language: 'multi',
    }),

    // FallbackAdapter: tries primary LLM, falls back to secondary on failure
    llm: new llm.FallbackAdapter({
      llms: [
        new inference.LLM({ model: 'openai/gpt-4.1-mini' }),
        new inference.LLM({ model: 'google/gemini-2.5-flash' }),
      ],
    }),

    // FallbackAdapter: tries primary TTS, falls back to secondary on failure
    tts: new tts.FallbackAdapter({
      ttsInstances: [
        new inference.TTS({
          model: 'cartesia/sonic-2',
          voice: 'a167e0f3-df7e-4d52-a9c3-f949145efdab',
        }),
        new inference.TTS({ model: 'inworld/inworld-tts-1' }),
      ],
    }),

    vad: ctx.proc.userData.vad as silero.VAD,
    turnDetection: new livekit.turnDetector.MultilingualModel(),
  });

  await session.start({
    agent: new Assistant(),
    room: ctx.room,
    inputOptions: {
      noiseCancellation: BackgroundVoiceCancellation(),
    },
  });

  return session;
}
