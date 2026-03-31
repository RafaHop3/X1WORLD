import asyncio
import httpx
import websockets
import json
import uuid
import time
from datetime import datetime, timezone

BASE_URL = "http://localhost:8000"
WS_URL = "ws://localhost:8000"
USER_1 = f"testuser_{uuid.uuid4().hex[:6]}"
USER_2 = f"testuser_{uuid.uuid4().hex[:6]}"
PWD = "Password123!"

# State
tokens = {}
rooms = []

async def check_health():
    async with httpx.AsyncClient() as client:
        try:
            r = await client.get(f"{BASE_URL}/health")
            if r.status_code == 200:
                print("OK Health check passed")
                return True
        except Exception:
            pass
    return False

async def test_auth():
    print("--- Testing Auth ---")
    async with httpx.AsyncClient() as client:
        # Register 1
        r = await client.post(f"{BASE_URL}/auth/register", json={"username": USER_1, "email": f"{USER_1}@test.com", "password": PWD})
        assert r.status_code == 201, f"Failed Register 1: {r.text}"
        data = r.json()
        tokens[USER_1] = data["access_token"]
        print(f"OK Registered {USER_1}")

        # Register 2
        r = await client.post(f"{BASE_URL}/auth/register", json={"username": USER_2, "email": f"{USER_2}@test.com", "password": PWD})
        assert r.status_code == 201, f"Failed Register 2: {r.text}"
        data = r.json()
        tokens[USER_2] = data["access_token"]
        print(f"OK Registered {USER_2}")

        # Login
        r = await client.post(f"{BASE_URL}/auth/login", json={"email": f"{USER_1}@test.com", "password": PWD})
        assert r.status_code == 200, f"Failed Login: {r.text}"
        cookies = r.cookies
        print(f"OK Logged in {USER_1}, got refresh cookie")

        # Refresh
        client.cookies = cookies
        r = await client.post(f"{BASE_URL}/auth/refresh")
        assert r.status_code == 200, f"Failed Refresh: {r.text}"
        tokens[USER_1] = r.json()["access_token"]
        print(f"OK Refresh token rotated")


async def test_matchmaking():
    print("--- Testing Matchmaking ---")
    async with httpx.AsyncClient() as client:
        headers1 = {"Authorization": f"Bearer {tokens[USER_1]}"}
        headers2 = {"Authorization": f"Bearer {tokens[USER_2]}"}

        # User 1 Queue Turn
        r = await client.post(f"{BASE_URL}/matchmaking/queue", json={"match_type": "turn"}, headers=headers1)
        assert r.status_code == 200, f"Failed queue: {r.text}"
        assert r.json()["in_queue"] == True
        assert r.json()["paired"] == False
        print(f"OK {USER_1} queued for turn match")

        # User 2 Queue Turn
        r = await client.post(f"{BASE_URL}/matchmaking/queue", json={"match_type": "turn"}, headers=headers2)
        assert r.status_code == 200, f"Failed queue: {r.text}"
        j = r.json()
        assert j["paired"] == True
        room_id = j["room_id"]
        rooms.append(room_id)
        print(f"OK {USER_2} queued and paired in {room_id}")

        # User 1 Check Status
        r = await client.get(f"{BASE_URL}/matchmaking/status", headers=headers1)
        j = r.json()
        assert j["paired"] == True
        assert j["room_id"] == room_id
        print(f"OK {USER_1} status updated to paired in {room_id}")


async def test_ws_turn(room_id):
    print(f"--- Testing WebSocket Turn ({room_id}) ---")
    uri1 = f"{WS_URL}/ws/game/{room_id}?token={tokens[USER_1]}"
    uri2 = f"{WS_URL}/ws/game/{room_id}?token={tokens[USER_2]}"

    import websockets.client
    
    async def drain_all(ws):
        while True:
            try:
                await asyncio.wait_for(ws.recv(), 0.1)
            except asyncio.TimeoutError:
                break
                
    async with websockets.client.connect(uri1) as ws1, websockets.client.connect(uri2) as ws2:
        print("OK WS Connections established")

        async def wait_for_game_start(ws, name):
            for _ in range(5):
                raw = await asyncio.wait_for(ws.recv(), 2.0)
                print(f"[RECV {name}] {raw}")
                msg = json.loads(raw)
                if msg.get("event") == "game_started":
                    return
            raise AssertionError(f"game_started not received for {name}")

        await wait_for_game_start(ws1, "ws1")
        await wait_for_game_start(ws2, "ws2")

        nonce = str(uuid.uuid4()).replace("-", "")
        now = int(datetime.now(timezone.utc).timestamp() * 1000)
        action = {
            "action_type": "move",
            "nonce": nonce,
            "timestamp": now,
            "position_x": 1,
            "position_y": 1
        }
        await ws1.send(json.dumps(action))
        
        # P1 moved, expecting player_moved
        resp = json.loads(await asyncio.wait_for(ws1.recv(), 2.0))
        assert resp["event"] == "player_moved"
        print("OK Move successful")

        await drain_all(ws1)
        await drain_all(ws2)

        # Anti replay
        action["timestamp"] = int(datetime.now(timezone.utc).timestamp() * 1000)
        await ws1.send(json.dumps(action))
        resp = json.loads(await asyncio.wait_for(ws1.recv(), 2.0))
        assert resp["event"] == "error"
        assert resp["code"] == "REPLAY_DETECTED"
        print("OK Anti-replay")

        await drain_all(ws1)
        await drain_all(ws2)

        # Invalid move P2
        action2 = {
            "action_type": "move",
            "nonce": str(uuid.uuid4()).replace("-", ""),
            "timestamp": int(datetime.now(timezone.utc).timestamp() * 1000),
            "position_x": 10,
            "position_y": 10
        }
        await ws2.send(json.dumps(action2))
        resp = json.loads(await asyncio.wait_for(ws2.recv(), 2.0))
        assert resp["event"] == "error"
        assert resp["code"] == "OUT_OF_BOUNDS"
        print("OK Out of bounds")

async def test_ws_signaling():
    print("--- Testing WebRTC Signaling ---")
    room_id = f"rtc_room_{uuid.uuid4().hex[:6]}"
    uri1 = f"{WS_URL}/signal/{room_id}?token={tokens[USER_1]}"
    uri2 = f"{WS_URL}/signal/{room_id}?token={tokens[USER_2]}"

    import websockets.client

    async with websockets.client.connect(uri1) as ws1, websockets.client.connect(uri2) as ws2:
        print("OK Signaling WS Connections established")
        
        # P1 sends offer
        await ws1.send(json.dumps({"type": "offer", "payload": {"sdp": "fake"}}))
        msg = await ws2.recv()
        assert json.loads(msg)["type"] == "offer"
        print("OK Offer relayed")

        # P2 sends answer
        await ws2.send(json.dumps({"type": "answer", "payload": {"sdp": "fake_ans"}}))
        msg = await ws1.recv()
        assert json.loads(msg)["type"] == "answer"
        print("OK Answer relayed")

        # P1 and P2 send desync
        await ws1.send(json.dumps({"type": "desync", "proof": "a"}))
        await ws2.send(json.dumps({"type": "desync", "proof": "b"}))
        
        # Both should receive match_invalidated
        msg1 = await ws1.recv()
        assert json.loads(msg1)["event"] == "match_invalidated"
        print("OK Desync match_invalidated received")


async def main():
    if not await check_health():
        print("FAIL Server is NOT running at http://localhost:8000. Start it first.")
        return

    try:
        await test_auth()
        await test_matchmaking()
        if rooms:
            await test_ws_turn(rooms[0])
        await test_ws_signaling()
        print("\nALL TESTS PASSED SUCCESSFULLY!")
    except AssertionError as e:
        print(f"\nTEST FAILED: {e}")
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"\nUNEXPECTED ERROR: {e}")

if __name__ == "__main__":
    asyncio.run(main())
