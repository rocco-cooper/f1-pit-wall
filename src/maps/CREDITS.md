Each image is 2400 × 825 pixels in Web Mercator (EPSG:3857), downloaded on 31 December 2026.

| Image | Source | License |
|---|---|---|
| `monaco-satellite.webp` | © IGN, [BD ORTHO](https://www.data.gouv.fr/datasets/bd-ortho-r), photographed 26 June 2023 | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/wp-content/uploads/2017/04/ETALAB-Licence-Ouverte-v2.0.pdf) |
| `monaco-terrain.webp` | © IGN, [MNS LiDAR HD](https://www.data.gouv.fr/datasets/mns-lidar-hd/), hillshade | Licence Ouverte 2.0 |
| `spa-satellite.webp` | © Service public de Wallonie (SPW), [Orthophotos 2025 - Printemps](https://metawal.wallonie.be/geonetwork/srv/api/records/c28d5647-4b33-4cec-baa5-dda1f8443678) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `spa-terrain.webp` | © Service public de Wallonie (SPW), [MNT 2021-2022 - Hillshade](https://metawal.wallonie.be/geonetwork/srv/api/records/89b00953-efdb-449b-baec-1c8e7ce483b5) | CC BY 4.0 |

## Edits

- **All:** cropped, darkened, faded out at the edges and compressed as WebP (quality 80).
- **Satellite:** colours muted to 65%, then brightness cut to 60%.
- **Terrain:** grey replaced with a scale from `#0c1519` to `#586b75`.
- **Monaco:** the sea has gaps in both sources, filled with a flat colour. The pixelated area around
  the palace is in the original photo.

## Downloads

- Monaco: `https://data.geopf.fr/wms-r/wms`, layers `ORTHOIMAGERY.ORTHOPHOTOS` and
  `IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW`, box `824275,5423979,828994,5425602`
- Spa: `https://geoservices.wallonie.be/arcgis/rest/services/`, services
  `IMAGERIE/ORTHO_2025_PRINTEMPS` and `RELIEF/WALLONIE_MNT_2021_2022_HILLSHADE`, box
  `658740,6520341,670098,6524245`
