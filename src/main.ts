/**
 * LiveKit Voice Agent - Node.js Learning Project
 *
 * Run different steps with: STEP=1 pnpm dev, STEP=2 pnpm dev, etc.
 * Or use: pnpm dev:1, pnpm dev:2, ... pnpm dev:6
 */

import {
  type JobContext,
  type JobProcess,
  ServerOptions,
  cli,
  defineAgent,
  voice,
} from '@livekit/agents';
import * as silero from '@livekit/agents-plugin-silero';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

import { createSession as createSession1 } from './steps/1-basic.js';
import { createSession as createSession2 } from './steps/2-turn-detection.js';
import { createSession as createSession3 } from './steps/3-fallback-adapters.js';
import { createSession as createSession4 } from './steps/4-metrics-preemptive.js';
import { createSession as createSession5 } from './steps/5-tools-mcp.js';
import { createSession as createSession6 } from './steps/6-consent-escalation.js';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const STEP = parseInt(process.env.STEP ?? '1', 10);
const steps: Record<number, (ctx: JobContext) => Promise<voice.AgentSession>> = {
  1: createSession1,
  2: createSession2,
  3: createSession3,
  4: createSession4,
  5: createSession5,
  6: createSession6,
};

const createSession = steps[STEP] ?? steps[1];

export default defineAgent({
  prewarm: async (proc: JobProcess) => {
    proc.userData.vad = await silero.VAD.load();
  },
  entry: async (ctx: JobContext) => {
    const session = await createSession(ctx);

    await ctx.connect();

    if (STEP !== 6) {
      session.generateReply({
        instructions: 'Greet the user and offer your assistance.',
      });
    }
  },
});

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    agentName: 'livekit-voice-agent',
  })
);
