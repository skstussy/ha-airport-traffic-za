// Build the HA brand icons and the small local card mark from one SVG.
const sharp = require("sharp");
const path = require("node:path");
const folder = path.resolve(
  __dirname,
  "../custom_components/ha_airport_traffic_za",
);
async function exportIcons() {
  for (const [name, size] of [
    ["brand/icon.png", 256],
    ["brand/icon@2x.png", 512],
    ["www/icon.png", 128],
  ]) {
    await sharp(path.join(__dirname, "icon.svg"), { density: 288 })
      .resize(size, size)
      .png()
      .toFile(path.join(folder, name));
  }
}
exportIcons();
