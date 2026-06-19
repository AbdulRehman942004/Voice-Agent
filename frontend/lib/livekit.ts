import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import type { Session } from "./auth";

const AGENT_NAME = "mani";

/**
 * Mint a LiveKit access token for a signed-in shopper.
 *
 * The user's id is embedded in the participant *metadata* so the Python agent
 * can read it on connect and operate on the right cart/orders.
 *
 * Each session gets a *fresh, unique* room name. Explicit agent dispatch only
 * fires when a room is first created, so reusing a room name (e.g. after a
 * logout/login) would join a lingering empty room and Mani would never be
 * dispatched. A unique name guarantees a brand-new room — and therefore a
 * fresh dispatch — every single time. The cart/orders follow the user_id in
 * the DB, not the room, so nothing is lost.
 */
export async function createLiveKitToken(session: Session) {
  const at = new AccessToken(
    process.env.LIVEKIT_API_KEY,
    process.env.LIVEKIT_API_SECRET,
    {
      identity: session.email,
      name: session.name,
      metadata: JSON.stringify({ user_id: session.user_id }),
    }
  );
  const roomName = `mani-${session.user_id}-${Date.now()}`;
  at.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
  });
  // Explicit dispatch: drop the named "mani" agent into this room on join.
  // emptyTimeout cleans the room up shortly after the shopper leaves so unique
  // rooms don't pile up.
  at.roomConfig = new RoomConfiguration({
    agents: [new RoomAgentDispatch({ agentName: AGENT_NAME })],
    emptyTimeout: 30,
  });
  return { token: await at.toJwt(), room: roomName };
}
