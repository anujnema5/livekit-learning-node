/**
 * Step 6: Consent & Escalation
 *
 * Learn: Production workflows - collect recording consent, escalate to manager.
 * Real-world voice agents need to collect consent before recording and
 * escalate to humans when the AI can't help or the user requests it.
 */

import { inference, llm, tts, voice } from '@livekit/agents';
import * as livekit from '@livekit/agents-plugin-livekit';
import * as silero from '@livekit/agents-plugin-silero';
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';

// Manager agent - handles escalations with a more authoritative voice
class Manager extends voice.Agent {
  constructor(chatCtx?: voice.Agent['chatCtx']) {
    super({
      instructions:
        'You are a manager for a team of helpful voice AI assistants. ' +
        'Handle escalations professionally.',
      chatCtx,
      tts: new inference.TTS({
        model: 'cartesia/sonic-3',
        voice: '0c9c3b1e-5c8d-4a7c-9a1b-8fbb3fbbacfa',
      }),
    });
  }
}

// Consent task - asks for recording permission
class CollectConsent extends voice.AgentTask<boolean> {
  constructor(chatCtx?: voice.Agent['chatCtx']) {
    super({
      instructions: `
        Ask for recording consent and get a clear yes or no answer.
        Be polite and professional.
      `,
      chatCtx,
      tools: {
        consentGiven: llm.tool({
          description: 'Use this when the user gives consent to record.',
          execute: async () => {
            this.complete(true);
          },
        }),
        consentDenied: llm.tool({
          description: 'Use this when the user denies consent to record.',
          execute: async () => {
            this.complete(false);
          },
        }),
      },
    });
  }

  async onEnter(): Promise<void> {
    const handle = this.session.generateReply({
      instructions: `
        Briefly introduce yourself, then ask for permission to record the call for quality assurance and training purposes.
        Make it clear that they can decline.
      `,
    });
    await handle.waitForPlayout();
  }
}

// Main assistant with consent flow and escalation
class Assistant extends voice.Agent {
  constructor() {
    super({
      instructions: 'You are a friendly customer service representative.',
      tools: {
        escalateToManager: llm.tool({
          description: 'Escalate the call to a manager on user request.',
          execute: async () => {
            return llm.handoff({
              agent: new Manager(this.chatCtx),
              returns: 'Escalating you to my manager now.',
            });
          },
        }),
      },
    });
  }

  async onEnter(): Promise<void> {
    const consent = await new CollectConsent(this.chatCtx).run();
    if (consent) {
      await this.session.say(
        'Thank you for consenting to the recording. How can I assist you today?'
      );
    } else {
      await this.session.say(
        'No problem, I won\'t record our conversation. How can I assist you today?'
      );
    }
  }
}

export async function createSession(ctx: { room: any; proc: { userData: { vad?: any } } }) {
  const session = new voice.AgentSession({
    stt: new inference.STT({
      model: 'deepgram/nova-3',
      language: 'multi',
    }),

    llm: new llm.FallbackAdapter({
      llms: [
        new inference.LLM({ model: 'openai/gpt-4.1-mini' }),
        new inference.LLM({ model: 'google/gemini-2.5-flash' }),
      ],
    }),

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

    voiceOptions: {
      preemptiveGeneration: true,
    },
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
