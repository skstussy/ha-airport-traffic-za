"""Build local route data from OurAirports CSV, country-flag-icons and the logo archive."""

import csv
import json
import re
import sys
import tarfile
import zipfile
from pathlib import Path

TARGET = Path(__file__).resolve().parents[1] / "custom_components" / "ha_airport_traffic_za"
# South African services, regional connections and common long-haul origins.
CODES = set(
    """
CPT JNB DUR HLA BFN PLZ ELS GRJ MQP KIM PZB PTG UTN RCB SZK HDS MGH MBD MZQ PHW SIS UTT
PRY QRA GCJ HRS INY ASS ULX AAM NGL WEL VYD SDB PBZ
WDH ERS WVB LUD OND GBE MUB BBK FRW HRE BUQ VFA LUN NLA LVI SLI MFU
MPM BEW VNX INH TET POL APL VXC MTS SHO MSU LUN LLW BLZ LAD NBJ FIH FBM BZV PNR
NBO MBA EBB KGL DAR JRO ZNZ ADD WIL LOS ABV ACC LFW ABJ DKR DSS CMN RAK CAI HRG
MRU SEZ TNR NOS RUN DZA HAH CDG ORY LHR LGW MAN STN EDI DUB AMS BRU LUX FRA MUC DUS
BER HAM STR ZRH GVA VIE LIS MAD BCN FCO MXP ATH IST SAW OSL ARN HEL CPH WAW PRG BUD
DXB AUH DOH DWC SHJ MCT JED RUH TLV BEY AMM KWI BAH SIN HKG CAN PEK SZX PVG HND NRT
ICN KUL BKK DEL BOM BLR CMB MLE KHI SYD PER MEL BNE AKL CGK DPS GRU GIG EZE SCL
ATL JFK EWR IAD LAX ORD SFO DFW MIA BOS IAH YUL YYZ YVR YHZ HOU PHL DEN
""".split()
)
CARRIERS = """AFR MAU LNK BAW KEM DAL UAE ETH SFR KQA KLM GBB DLH QTR RWD SIA SAA DTA
THY UAL VIR CFG EDW SWR MSR BOT PFZ CPA AZB VRE LAM""".split()


def build(csv_path, flags_path, logos_path):
    with open(csv_path, encoding="utf-8") as source:
        places = {
            row["iata_code"]: [
                row["municipality"] or row["name"],
                row["name"],
                row["iso_country"],
                round(float(row["latitude_deg"]), 4),
                round(float(row["longitude_deg"]), 4),
            ]
            for row in csv.DictReader(source)
            if row["iata_code"] in CODES and row["type"] != "closed"
        }
    print("Missing codes:", CODES - places.keys())
    places["HLA"][0] = "Lanseria"
    places["LHR"][0] = "London Heathrow"
    places["JNB"][0] = "Johannesburg"
    data = json.dumps(places, ensure_ascii=False, sort_keys=True, separators=(", ", ": "))
    (TARGET / "route_data.py").write_text(
        '"""Selected OurAirports records. Generated with tools/build_routes.py."""\n\n'
        "# City, airport, country, latitude and longitude.\nPLACES = "
        + data.replace("], ", "],\n")
        + "\n",
        encoding="utf-8",
    )
    icons = TARGET / "www" / "routes"
    icons.mkdir(exist_ok=True)
    with tarfile.open(flags_path) as flags:
        (icons / "LICENSE-flags.txt").write_bytes(flags.extractfile("package/LICENSE").read())
        for code in {p[2] for p in places.values()}:
            svg = flags.extractfile(f"package/3x2/{code}.svg").read()
            if re.search(
                rb"<(?:script|foreignObject|image|iframe|style)|\bon\w+=|href=[\"'](?!#)", svg, re.I
            ):
                raise ValueError(code)
            (icons / f"flag-{code}.svg").write_bytes(svg)
    with zipfile.ZipFile(logos_path) as archive:
        for airline in CARRIERS:
            logo = archive.read(f"airlines-logos-dataset-master/images/{airline}.png")
            if not logo.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError(airline)
            (icons / f"{airline}.png").write_bytes(logo)


if __name__ == "__main__":
    build(*sys.argv[1:])
