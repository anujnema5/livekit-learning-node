# LiveKit Voice Agent - Node.js Learning Project

A Node.js port of the Python LiveKit voice agent learning project. Progress through 6 steps to learn LiveKit Agents for Node.js.

## Prerequisites

- **Node.js** >= 20
- **pnpm** >= 10
- [LiveKit Cloud](https://cloud.livekit.io/) account (or self-hosted LiveKit)

## Setup

1. **Install dependencies**

   ```bash
   pnpm install
   ```

2. **Configure environment**

   Copy `.env.example` to `.env.local` and add your LiveKit credentials:

   ```bash
   cp .env.example .env.local
   ```

   Required variables:
   - `LIVEKIT_URL`
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET`

   Or use the LiveKit CLI:

   ```bash
   lk cloud auth
   lk app env -w -d .env.local
   ```

3. **Download model files** (Silero VAD, turn detector)

   ```bash
   pnpm run download-files
   ```

## Learning Steps

| Step | Command | What you'll learn |
|------|---------|-------------------|
| 1 | `pnpm dev:1` | Basic voice pipeline: STT, LLM, TTS, VAD |
| 2 | `pnpm dev:2` | Multilingual turn detection |
| 3 | `pnpm dev:3` | Fallback adapters (LLM, TTS) for resilience |
| 4 | `pnpm dev:4` | Metrics, preemptive generation, usage logging |
| 5 | `pnpm dev:5` | Function tools (weather lookup) |
| 6 | `pnpm dev:6` | Consent collection & manager escalation |

Or use the `STEP` env var:

```bash
STEP=3 pnpm dev
```

## Project Structure

```
livekit-bridge-voice-agent-node/
├── src/
│   ├── main.ts              # Entry point, selects step by STEP env
│   └── steps/
│       ├── 1-basic.ts       # Minimal voice agent
│       ├── 2-turn-detection.ts
│       ├── 3-fallback-adapters.ts
│       ├── 4-metrics-preemptive.ts
│       ├── 5-tools-mcp.ts   # Function tools
│       └── 6-consent-escalation.ts
├── package.json
├── tsconfig.json
├── vite.config.ts
└── .env.example
```

## Python vs Node.js

This project mirrors the Python learning files in `livekit-bridge-voice-agent/`:

| Python | Node.js |
|--------|---------|
| `1.agent.py` | `steps/1-basic.ts` |
| `2.agent.py` | `steps/2-turn-detection.ts` |
| `3.agent.py` | `steps/3-fallback-adapters.ts` |
| `4.agent.py` | `steps/4-metrics-preemptive.ts` |
| `5.agent.py` | `steps/5-tools-mcp.ts` |
| `agent.py` | `steps/6-consent-escalation.ts` |

**Note:** STT FallbackAdapter and MCP server integration are available in the Python SDK; Node.js uses single STT and local function tools.

## Run the Agent

```bash
# Development (connects to LiveKit Cloud)
pnpm dev

# Production
pnpm build
pnpm start
```

## Frontend

Use the [LiveKit Agents Playground](https://docs.livekit.io/agents/start/playground/) or any [LiveKit frontend starter](https://docs.livekit.io/frontends/) to speak with your agent.

## License

MIT
