"""Four-seat, ephemeral SKYSHIELD rooms. No recorder events or external traffic."""

from collections import deque
from time import monotonic


class Rooms:
    """Bind each seat to the HA connection that subscribed to it."""

    def __init__(self, clock=monotonic):
        self.clock = clock
        self.rooms = {}
        self.seats = {}

    def enter(self, connection, code, airport, host, send):
        key = (airport, code)
        if connection in self.seats:
            raise ValueError("Already in a room")
        if host:
            if key in self.rooms or len(self.rooms) >= 32:
                raise ValueError("Room unavailable")
            self.rooms[key] = {}
        room = self.rooms.get(key)
        if room is None or len(room) >= 4:
            raise ValueError("Room missing or full")
        used = {self.seats[c][3] for c in room}
        number = next(i for i in range(4) if i not in used)
        room[connection] = send
        self.seats[connection] = (key, host, deque(), number)
        if not host:
            send("seat", str(number))
            next(iter(room.values()))("joined", str(number))

    def relay(self, connection, kind, data):
        seat = self.seats.get(connection)
        if seat is None:
            raise ValueError("No active room")
        key, host, recent, number = seat
        allowed = ("setup", "start", "frame", "end", "roster") if host else ("ready", "input")
        if kind not in (*allowed, "pause", "resume", "ping", "hangar"):
            raise ValueError("Invalid action for seat")
        if not isinstance(data, str) or len(data) > (65536 if kind in ("frame", "end") else 1536):
            raise ValueError("Invalid flight packet")
        now = self.clock()
        while recent and now - recent[0] >= 1:
            recent.popleft()
        if len(recent) >= 36:
            raise ValueError("Flight update limit reached")
        recent.append(now)
        for member, send in self.rooms[key].items():
            if member is connection:
                continue
            if kind in ("input", "ready"):
                if self.seats[member][1]:
                    send(kind, f"{number}:{data}")
            else:
                send(kind, data)

    def leave(self, connection, subscription=None):
        seat = self.seats.get(connection)
        if not seat or (subscription and self.rooms[seat[0]].get(connection) is not subscription):
            return
        del self.seats[connection]
        if not seat[1]:
            room = self.rooms[seat[0]]
            del room[connection]
            next(iter(room.values()))("departed", str(seat[3]))
            return
        room = self.rooms.pop(seat[0])
        for member, send in room.items():
            if member is not connection:
                self.seats.pop(member, None)
                send("left", "")
