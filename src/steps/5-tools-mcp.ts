/**
 * Step 5: Function Tools & MCP
 *
 * Learn: Add function tools so the LLM can call external APIs (e.g. weather).
 * Tools let your agent fetch real-time data and take actions.
 * Note: MCP (Model Context Protocol) integration is available in Python SDK;
 * Node.js uses local function tools. For LiveKit API info, use a custom tool.
 */

import { inference, llm, tts, voice } from '@livekit/agents';
import * as livekit from '@livekit/agents-plugin-livekit';
import * as silero from '@livekit/agents-plugin-silero';
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';
import { z } from 'zod';

const logger = { info: (...args: unknown[]) => console.log('[INFO]', ...args) };

function weatherCodeToText(code: number): string {
  if (code === 0) return 'clear skies';
  if (code >= 1 && code <= 3) return code === 1 ? 'partly cloudy' : 'cloudy';
  if (code >= 45 && code <= 48) return 'foggy';
  if (code >= 51 && code <= 67) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 99) return code >= 95 ? 'showers or storms' : 'rain showers';
  return 'variable conditions';
}

// Agent with a weather lookup tool
class Assistant extends voice.Agent {
  constructor() {
    super({
      instructions:
        'You are an upbeat, slightly sarcastic voice AI for tech support. ' +
        'Help the caller fix issues without rambling, and keep replies under 3 sentences. ' +
        'You can also look up the weather if asked.',
      tools: {
        lookupWeather: llm.tool({
          description:
            'Look up current weather for a city or location. Use this when the user asks about weather, temperature, or conditions in a specific place.',
          parameters: z.object({
            location: z
              .string()
              .describe('The city name or location to look up (e.g. "London", "New York", "Tokyo")'),
          }),
          execute: async ({ location }) => {
            logger.info('Looking up weather for', location);

            try {
              // 1. Geocoding: Convert city name to lat/lon
              const geoRes = await fetch(
                `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1`
              );
              const geoData = (await geoRes.json()) as { results?: Array<{ latitude: number; longitude: number; name: string }> };

              if (!geoData.results?.length) {
                return `Could not find location: ${location}`;
              }

              const { latitude: lat, longitude: lon, name: placeName } = geoData.results[0];

              // 2. Fetch weather
              const weatherRes = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&temperature_unit=fahrenheit`
              );

              if (weatherRes.status !== 200) {
                return `Weather data for ${placeName} is currently unavailable.`;
              }

              const wData = (await weatherRes.json()) as { current_weather?: { temperature?: number; weathercode?: number } };
              const current = wData.current_weather;
              if (!current) {
                return `Weather data for ${placeName} is currently unavailable.`;
              }

              const temp = current.temperature ?? 'N/A';
              const code = current.weathercode ?? 0;
              const conditions = weatherCodeToText(code);

              return `In ${placeName}, it's ${temp} degrees Fahrenheit with ${conditions}.`;
            } catch (err) {
              logger.info('Weather tool error:', err);
              return 'An unexpected error occurred while fetching the weather.';
            }
          },
        }),
      },
    });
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
