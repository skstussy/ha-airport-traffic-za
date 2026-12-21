# Offline aircraft reference

The catalogue covers the 193 codes recognised by the dashboard. Codes can describe a family or overlap with another designator. A dedicated illustration is an artist’s impression of the model. Paintwork, equipment and even proportions can differ from an actual aircraft. Never use artwork for identification or flight planning.

## Published examples

The card stores a small selection of specifications locally. Seating refers to one configuration, including crew on the two light aircraft. The cruise field is omitted when only maximum airspeed is available. No website is contacted to display these data.

- Delta fleet examples include [A319](https://www.delta.com/us/en/aircraft/airbus/a319), [A320](https://www.delta.com/us/en/aircraft/airbus/a320), [A321](https://www.delta.com/us/en/aircraft/airbus/a321), [A21N](https://www.delta.com/us/en/aircraft/airbus/a321-neo), [A332](https://www.delta.com/us/en/aircraft/airbus/a330-200), [A333](https://www.delta.com/us/en/aircraft/airbus/a330-300), [A359](https://www.delta.com/us/en/aircraft/airbus/a350), [B738](https://www.delta.com/us/en/aircraft/boeing/737-800), [B739](https://www.delta.com/us/en/aircraft/boeing/737-900er), [B712](https://www.delta.com/us/en/aircraft/boeing/717), [B752](https://www.delta.com/us/en/aircraft/boeing/757-200), [B753](https://www.delta.com/us/en/aircraft/boeing/757-300), [B763](https://www.delta.com/us/en/aircraft/boeing/767-300er), [B764](https://www.delta.com/us/en/aircraft/boeing/767-400er), [BCS1](https://www.delta.com/us/en/aircraft/airbus/a220-100), [BCS3](https://www.delta.com/us/en/aircraft/airbus/a220-300), [CRJ9](https://www.delta.com/us/en/aircraft/bombardier/crj-900).
- British Airways examples include [A388](https://www.britishairways.com/content/information/about-ba/fleet-facts/airbus-a380-800), [A35K](https://www.britishairways.com/content/information/about-ba/fleet-facts/airbus-a350-1000), [B77W](https://www.britishairways.com/content/information/about-ba/fleet-facts/boeing-777-300), [B789](https://www.britishairways.com/content/information/about-ba/fleet-facts/boeing-787-9).
- Manufacturer data cover [Sling 2](https://slingaircraft.com/aircraft/sling-2/) and [Skyhawk](https://cessna.txtav.com/en/piston/cessna-skyhawk).

## Illustrations

The 48 existing examples use their original compressed WebP sheets. Each of the 145 new examples has a separate WebP named by type in [airframes](../custom_components/ha_airport_traffic_za/www/airframes). The dashboard looks up visible bounds in [portraits.js](../custom_components/ha_airport_traffic_za/www/portraits.js) and loads the selected local file. This keeps the original alpha transparency and permits the same artwork to be used in the catalogue, TV and side cameras.

For maintenance, see the [generation prompts](aircraft-prompts.md). The built-in image generator was used with transparent backgrounds. Image generation is a build-time activity. Home Assistant never calls an image service.
