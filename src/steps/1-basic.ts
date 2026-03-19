/**
 * Step 1: Basic Voice Agent
 *
 * Learn: Minimal voice AI pipeline with STT, LLM, TTS, and VAD.
 * - Speech-to-Text: converts user's voice to text
 * - LLM: brain of the AI (understands & replies)
 * - Text-to-Speech: converts AI response to voice
 * - Voice Activity Detection: detects when user is speaking
 */

import { inference, voice } from '@livekit/agents';
import * as silero from '@livekit/agents-plugin-silero';
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';

// This class defines how your AI behaves
class Assistant extends voice.Agent {
  constructor() {
    super({
      // This is like the "personality" or instructions for your AI
      instructions: 'You are a helpful voice AI assistant.',
    });
  }
}

export async function createSession(ctx: { room: any; proc: { userData: { vad?: any } } }) {
  const session = new voice.AgentSession({
    // Speech-to-Text: converts user's voice to text
    stt: new inference.STT({
      model: 'deepgram/nova-3',
      language: 'multi',
    }),

    // LLM: brain of the AI (understands & replies)
    llm: new inference.LLM({
      model: 'openai/gpt-4.1-mini',
    }),

    // Text-to-Speech: converts AI response to voice
    tts: new inference.TTS({
      model: 'cartesia/sonic-3',
      voice: '9626c31c-bec5-4cca-baa8-f8ba9e84c8bc',
    }),

    // Voice Activity Detection: detects when user is speaking
    vad: ctx.proc.userData.vad as silero.VAD,
  });

  await session.start({
    agent: new Assistant(),
    room: ctx.room,
    inputOptions: {
      // Removes background noise (very useful in real calls)
      noiseCancellation: BackgroundVoiceCancellation(),
    },
  });

  return session;
}
