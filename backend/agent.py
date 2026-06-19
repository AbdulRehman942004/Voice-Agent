"""
Mani — Grocery Delivery Voice Agent (LiveKit Agents worker)

Pipeline:
  STT  : Deepgram  (nova-3)
  LLM  : OpenAI    (gpt-4o-mini)
  TTS  : Deepgram  (aura-2)   # same free Deepgram account covers STT + TTS
  VAD  : bundled Silero + local turn detector (handles interruptions / silence)

Tools:
  - Business  (store ops)      -> tools.BUSINESS_TOOLS
  - App control (theme/nav/out)-> app_control.APP_CONTROL_TOOLS  (browser RPC)

Run (from project root, venv active, LiveKit server + Postgres up):
  python backend/agent.py dev          # dev mode, connects to LIVEKIT_URL
  python backend/agent.py console       # talk to Mani straight from the terminal
"""
from __future__ import annotations

import json
from pathlib import Path

from dotenv import load_dotenv
from livekit import agents
from livekit.agents import Agent, AgentSession, RoomInputOptions
from livekit.plugins import deepgram, openai
from livekit.plugins.turn_detector.multilingual import MultilingualModel

import store
from app_control import APP_CONTROL_TOOLS
from tools import BUSINESS_TOOLS, ManiUserData

# Load env from the project root .env (one level up from backend/)
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env")

PROMPT_PATH = Path(__file__).resolve().parent / "prompts" / "system_prompt.txt"
SYSTEM_PROMPT = PROMPT_PATH.read_text(encoding="utf-8")

DEMO_USER_EMAIL = "demo@mani.shop"


class ManiAgent(Agent):
    def __init__(self) -> None:
        super().__init__(
            instructions=SYSTEM_PROMPT,
            tools=[*BUSINESS_TOOLS, *APP_CONTROL_TOOLS],
        )


async def _resolve_user_id(ctx: agents.JobContext) -> int:
    """
    Figure out which shopper we're serving.

    The Next.js client embeds the signed-in user's id in the participant's
    metadata ({"user_id": N}) when it mints the LiveKit token. If that's
    present we use it; otherwise we fall back to the seeded demo shopper so the
    agent is fully usable from the bare LiveKit console too.
    """
    for p in ctx.room.remote_participants.values():
        if p.metadata:
            try:
                uid = json.loads(p.metadata).get("user_id")
                if uid is not None:
                    return int(uid)
            except (ValueError, TypeError):
                pass
    pool = await store.get_pool()
    async with pool.acquire() as con:
        row = await con.fetchrow("SELECT id FROM users WHERE email=$1", DEMO_USER_EMAIL)
    return row["id"] if row else 1


async def entrypoint(ctx: agents.JobContext) -> None:
    await ctx.connect()

    user_id = await _resolve_user_id(ctx)

    session = AgentSession[ManiUserData](
        userdata=ManiUserData(user_id=user_id, room=ctx.room),
        stt=deepgram.STT(model="nova-3", language="en"),
        llm=openai.LLM(model="gpt-4o-mini"),
        tts=deepgram.TTS(model="aura-2-thalia-en"),   # warm, friendly Aura-2 voice
        # VAD: omitted on purpose — AgentSession bundles a local Silero VAD by default.
        turn_detection=MultilingualModel(),  # local ONNX turn-detector (no cloud)
    )

    await session.start(
        room=ctx.room,
        agent=ManiAgent(),
        room_input_options=RoomInputOptions(),
    )

    # Speak first — use the opening line defined in the system prompt.
    await session.generate_reply(
        instructions="Deliver your opening line exactly as defined in your instructions."
    )


if __name__ == "__main__":
    # agent_name enables explicit dispatch: the frontend's token requests the
    # "mani" agent for the room, so the worker is reliably dropped in on join.
    agents.cli.run_app(
        agents.WorkerOptions(entrypoint_fnc=entrypoint, agent_name="mani")
    )
