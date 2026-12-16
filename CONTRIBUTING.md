# Development

Use Python 3.13 or newer for the provider and card suite.

```sh
python -m pip install -r requirements-test.txt
python -m playwright install chromium --only-shell
python -m pytest -q tests/test_feeds.py tests/test_movements.py tests/test_card.py
ruff check .
ruff format --check .
```

Run `python tests/test_card.py` to regenerate the README previews with synthetic data. Browser tests serve the actual card and map from local fixtures. The separate Home Assistant job runs on Linux with Python 3.14. See [Validate](.github/workflows/validate.yml) for its dependencies.

The bundled map is generated from public-domain [Natural Earth 1:10m GeoJSON](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson). Place the `ne_10m_` layers for land, lakes, rivers_lake_centerlines, roads and populated_places_simple in a folder, install Shapely 2 and run `python tools/build_map.py path/to/folder`. No map download is needed at runtime.

### Brand and relief assets

Normal installs and tests use committed assets. For a rebuild, use Node 22 or newer with `sharp` and `pngjs`. Run commands from the repository root.

- `node tools/export_icon.cjs` renders the editable `tools/icon.svg` at 128, 256 and 512 pixels.
- `node tools/build_terrain.cjs` reads airport coordinates using the Python interpreter named by `PYTHON` (defaults to `python`). It downloads [Mapzen Terrarium elevation data](https://registry.opendata.aws/terrain-tiles/) into the ignored cache, projects the data onto each airport’s local grid and shades the terrain. See [attribution](README.md#credits). The installed card never contacts the elevation service.

Keep test flights synthetic. Never commit provider credentials, private addresses or Home Assistant state exports.
