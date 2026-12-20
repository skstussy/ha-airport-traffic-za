"""Match flight identifiers and detect transitions in successful radar reports."""

import re

from .feeds import Record, is_airborne

# ICAO callsign prefix -> (IATA booking code, display name). No network lookup.
AIRLINES = {
    "SKK": ("KP", "ASKY Airlines"),
    "ATC": ("TC", "Air Tanzania"),
    "UGD": ("UR", "Uganda Airlines"),
    "SEY": ("HM", "Air Seychelles"),
    "RAM": ("AT", "Royal Air Maroc"),
    "AWA": ("AW", "Africa World Airlines"),
    "QFA": ("QF", "Qantas"),
    "ETD": ("EY", "Etihad Airways"),
    "AIC": ("AI", "Air India"),
    "SVA": ("SV", "Saudia"),
    "IBE": ("IB", "Iberia"),
    "TAP": ("TP", "TAP Air Portugal"),
    "AFR": ("AF", "Air France"),
    "BOT": ("BP", "Air Botswana"),
    "MAU": ("MK", "Air Mauritius"),
    "LNK": ("4Z", "Airlink"),
    "BAW": ("BA", "British Airways"),
    "KEM": ("5Z", "CemAir"),
    "CPA": ("CX", "Cathay Pacific"),
    "CFG": ("DE", "Condor"),
    "DAL": ("DL", "Delta Air Lines"),
    "EDW": ("WK", "Edelweiss Air"),
    "MSR": ("MS", "EgyptAir"),
    "UAE": ("EK", "Emirates"),
    "ETH": ("ET", "Ethiopian Airlines"),
    "SFR": ("FA", "FlySafair"),
    "KQA": ("KQ", "Kenya Airways"),
    "KLM": ("KL", "KLM"),
    "LAM": ("TM", "LAM Mozambique"),
    "GBB": ("GE", "LIFT"),
    "DLH": ("LH", "Lufthansa"),
    "PFZ": ("P0", "Proflight Zambia"),
    "QTR": ("QR", "Qatar Airways"),
    "RWD": ("WB", "RwandAir"),
    "SIA": ("SQ", "Singapore Airlines"),
    "SAA": ("SA", "South African Airways"),
    "SWR": ("LX", "SWISS"),
    "DTA": ("DT", "TAAG Angola Airlines"),
    "THY": ("TK", "Turkish Airlines"),
    "UAL": ("UA", "United Airlines"),
    "VIR": ("VS", "Virgin Atlantic"),
    "AZB": ("ZN", "Zambia Airways"),
    "VRE": ("HF", "Air Côte d’Ivoire"),
}
PREFIXES = {iata: icao for icao, (iata, _) in AIRLINES.items()}
MOVEMENTS = {
    "detected": "Appears on radar",
    "overhead": "Enters the overhead radius",
    "approaching": "Approaches the airport",
    "landed": "Landing detected",
    "departed": "Departure detected",
}
FILTERS = ("flight_number", "airline", "registration")


def compact(value: str | None) -> str:
    """Ignore separators without turning arbitrary punctuation into a match."""
    return re.sub(r"[ -]", "", (value or "").strip().upper())


def flight_code(value: str | None) -> tuple[str, str]:
    """Canonical number and operating prefix. Preserve alphanumeric callsigns."""
    code = compact(value)
    if not re.fullmatch(r"[A-Z0-9]{3,10}", code) or not re.search("[0-9]", code):
        return "", ""
    if re.match("[A-Z]{3}", code):
        prefix, suffix = code[:3], code[3:]
    elif code[:2] in PREFIXES and code[2].isdigit():
        prefix, suffix = PREFIXES[code[:2]], code[2:]
    else:
        return code, ""
    if suffix.isdigit():
        suffix = suffix.lstrip("0") or "0"
    return prefix + suffix, prefix


def match_key(kind: str, value: str) -> str:
    """Use exact identifiers, never partial strings or wildcards."""
    code = compact(value)
    if kind == "airline":
        return PREFIXES.get(code, code if re.fullmatch("[A-Z]{3}", code) else "")
    if kind == "flight_number":
        return flight_code(code)[0]
    return code if re.fullmatch("[A-Z0-9]{3,12}", code) else ""


def identifiers(row: Record) -> dict[str, set[str]]:
    """The card may display a registration or hex ID when there is no callsign."""
    registration = match_key("registration", row.get("registration") or "")
    callsign = row.get("callsign") or row.get("flight")
    if compact(callsign) in {registration, compact(row["id"])}:
        callsign = None
    flight, airline = flight_code(callsign)
    number, operator = flight_code(row.get("flight_number"))
    return {
        "flight_number": {flight, number} - {""},
        "airline": {airline or operator} - {""},
        "registration": {registration} - {""},
    }


def observations(data: Record):
    """Use the same range, overhead and airport-board semantics as the sensors."""
    traffic = data["traffic"]
    for plane in traffic["aircraft"]:
        yield "detected", plane
        if is_airborne(plane) and plane["distance_km"] <= traffic["overhead_km"]:
            yield "overhead", plane
    board = data["movements"]
    for row in board["arrivals"] + board["departures"]:
        yield row["status"].lower(), row


class FlightEvents:
    """One airport. Ignore startup, repeat polls, ETA changes and a single missed report."""

    def __init__(self):
        self.active = None
        self.previous = set()

    def update(self, data: Record) -> list[tuple[str, str, str, Record]]:
        """Only successful polls advance the two-sample window."""
        current = set()
        changes = []
        for movement, row in observations(data):
            # Count aircraft individually even if an airline's total is unchanged.
            for kind, values in identifiers(row).items():
                for value in values:
                    key = (movement, kind, value, row["id"])
                    if (
                        self.active is not None
                        and key not in self.active
                        and key not in self.previous
                        and key not in current
                    ):
                        changes.append((movement, kind, value, row))
                    current.add(key)
        self.previous, self.active = self.active or set(), current
        return changes
