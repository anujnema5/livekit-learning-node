/**
 * Step 4: Metrics & Preemptive Generation
 *
 * Learn: Preemptive generation helps the agent start forming a response before
 * the user finishes speaking. Metrics track token count, audio duration, cost.
 * Log time-to-first-audio and usage summary on shutdown.
 */

import { inference, llm, metrics, tts, voice } from '@livekit/agents';
import * as livekit from '@livekit/agents-plugin-livekit';
import * as silero from '@livekit/agents-plugin-silero';
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';
import type { JobContext } from '@livekit/agents';

const logger = { info: (...args: unknown[]) => console.log('[INFO]', ...args) };

class Assistant extends voice.Agent {
  constructor() {
    super({
      instructions:
        'You are an upbeat, slightly sarcastic voice AI for tech support. ' +
        'Help the caller fix issues without rambling, and keep replies under 3 sentences.',
    });
  }
}

export async function createSession(
  ctx: JobContext & { room: any; proc: { userData: { vad?: any } } }
) {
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

    // Preemptive generation: agent starts forming a response before user finishes speaking.
    // The agent waits for a clear end of turn before speaking, but thinking has already begun.
    voiceOptions: {
      preemptiveGeneration: true,
    },
  });

  // Aggregate metrics across all conversation turns
  const usageCollector = new metrics.UsageCollector();
  let lastEouMetrics: metrics.EOUMetrics | null = null;

  // Metrics collected event fires after each component finishes processing
  session.on(voice.AgentSessionEventTypes.MetricsCollected, (ev) => {
    if (ev.metrics.type === 'eou_metrics') {
      lastEouMetrics = ev.metrics as metrics.EOUMetrics;
    }
    metrics.logMetrics(ev.metrics);
    usageCollector.collect(ev.metrics);
  });

  // Agent cycles through listening, thinking, speaking. When entering "speaking",
  // we measure delay between user finished speaking (EOU) and first audio frame.
  session.on(voice.AgentSessionEventTypes.AgentStateChanged, (ev) => {
    if (ev.newState === 'speaking' && lastEouMetrics?.speechId) {
      const delayMs = lastEouMetrics.endOfUtteranceDelayMs;
      logger.info('Time to first audio frame:', delayMs, 'ms');
    }
  });

  ctx.addShutdownCallback(async () => {
    const summary = usageCollector.getSummary();
    logger.info('Usage summary:', summary);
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
