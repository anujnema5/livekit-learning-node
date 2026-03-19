/**
 * Step 2: Turn Detection
 *
 * Learn: Add Multilingual Turn Detection to know when the user has finished speaking.
 * Supports multiple languages for better conversation flow.
 */

import { inference, voice } from '@livekit/agents';
import * as livekit from '@livekit/agents-plugin-livekit';
import * as silero from '@livekit/agents-plugin-silero';
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';

// This class defines how your AI behaves
class Assistant extends voice.Agent {
  constructor() {
    super({
      instructions: 'You are a helpful voice AI assistant.',
    });
  }
}

export async function createSession(ctx: { room: any; proc: { userData: { vad?: any } } }) {
  const session = new voice.AgentSession({
    stt: new inference.STT({
      model: 'deepgram/nova-3',
      language: 'multi',
    }),

    llm: new inference.LLM({
      model: 'openai/gpt-4.1-mini',
    }),

    tts: new inference.TTS({
      model: 'cartesia/sonic-2',
    }),

    vad: ctx.proc.userData.vad as silero.VAD,

    // Multilingual Turn Detection: detects when the user has finished speaking,
    // supports multiple languages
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
