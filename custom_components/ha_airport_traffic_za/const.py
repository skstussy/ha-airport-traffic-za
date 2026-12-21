"""South African airports. Coordinates from OurAirports (public domain)."""

from typing import NamedTuple

DOMAIN = "ha_airport_traffic_za"
VERSION = "0.40.0"
HISTORY = f"{DOMAIN}.history"
QUOTA_CHANGED = f"{DOMAIN}.quota_changed"
# Relative imports ignore a query string on their parent module. Put the whole
# module graph and its assets under a new path on every upgrade.
CARD_PATH = f"/{DOMAIN}/{VERSION}"
USER_AGENT = f"HA-Airport-Traffic-ZA/{VERSION} (+https://github.com/skstussy/ha-airport-traffic-za)"
NAME = "HA Airport Traffic ZA"
DEFAULT_AIRPORT = "FACT"
FREE_RADAR_SECONDS = 210  # About 412 scheduled calls/day out of 500 per public IP.


def free_interval(options, airports=1):
    """Respect slower existing choices and share the keyless budget across airports."""
    requested = options.get("free_radar_interval", options.get("radar_interval", 60))
    return max(requested, FREE_RADAR_SECONDS * max(1, airports))


ATTRIBUTIONS = {
    "adsb": "adsb.lol contributors • ODbL 1.0",
    "fr24": "Flightradar24",
    "weather": "NOAA Aviation Weather Center",
    "board": "FlightAware AeroAPI",
}


class Airport(NamedTuple):
    iata: str
    name: str
    lat: float
    lon: float


AIRPORTS = {
    "FACT": Airport("CPT", "Cape Town International", -33.97403, 18.60433),
    "FAOR": Airport("JNB", "O.R. Tambo International", -26.14008, 28.24680),
    "FALE": Airport("DUR", "King Shaka International", -29.61338, 31.11794),
    "FALA": Airport("HLA", "Lanseria International", -25.93896, 27.92664),
    "FABL": Airport("BFN", "Bram Fischer International", -29.09270, 26.30240),
    "FAPE": Airport("PLZ", "Chief Dawid Stuurman International", -33.98972, 25.61735),
    "FAEL": Airport("ELS", "King Phalo", -33.03560, 27.82590),
    "FAGG": Airport("GRJ", "George", -34.00560, 22.37890),
    "FAKN": Airport("MQP", "Kruger Mpumalanga International", -25.38333, 31.10533),
    "FAKM": Airport("KIM", "Kimberley", -28.80540, 24.76487),
    "FAPM": Airport("PZB", "Pietermaritzburg", -29.64900, 30.39870),
    "FAPP": Airport("PTG", "Polokwane International", -23.84527, 29.45862),
    "FAUP": Airport("UTN", "Upington", -28.40025, 21.26359),
    "FARB": Airport("RCB", "Richards Bay", -28.74100, 32.09210),
    "FASZ": Airport("SZK", "Skukuza", -24.96085, 31.58859),
    "FAHT": Airport("HDS", "Hoedspruit", -24.36186, 31.05292),
    "FAMG": Airport("MGH", "Margate", -30.85740, 30.34300),
    "FAMM": Airport("MBD", "Mahikeng", -25.79840, 25.54800),
    "FAMU": Airport("MZQ", "Mkuze", -27.62610, 32.04430),
    "FAPH": Airport("PHW", "Phalaborwa", -23.93720, 31.15540),
    "FASS": Airport("SIS", "Sishen", -27.64860, 22.99930),
    "FAUT": Airport("UTT", "Mthatha", -31.54636, 28.67336),
}


ACSA_PAGES = {
    "FACT": "cape-town-international-airport",
    "FAOR": "or-tambo-international-airport",
    "FALE": "king-shaka-international-airport",
    "FABL": "bram-fischer-international-airport",
    "FAPE": "Chief-Dawid-Stuurman-international-airport",
    "FAUP": "upington-international-airport",
    "FAEL": "King-Phalo-airport",
    "FAGG": "george-airport",
    "FAKM": "kimberley-airport",
}


def links(icao: str) -> dict[str, str]:
    """Public boards can show additional provider-specific information."""
    path = "723/cape-town-international-airport" if icao == "FACT" else AIRPORTS[icao].iata.lower()
    result = {
        "flightradar24": f"https://www.flightradar24.com/data/airports/{path}",
        "flightaware": f"https://www.flightaware.com/live/airport/{icao}",
    }
    if slug := ACSA_PAGES.get(icao):
        result["acsa"] = (
            f"https://www.airports.co.za/airports/{slug}/the-airport/flight-information"
        )
    return result
