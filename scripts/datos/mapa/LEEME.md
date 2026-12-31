# El mapa que está en el PC (31-12-2026)

Lo pidió Whisper con una foto del mapa del IGN («me gusta más el MAP IGN, ¿y se pueden descargar para que al hacer zoom no pete?»). El IGN solo dibuja España: aquí están los datos libres del mundo, y la app los dibuja con ese estilo (`src/topo`).

- **Archivo**: `biodata-topo.db`, al lado de la base de datos (166 MB). No va en las copias de seguridad ni en GitHub: se hace otra vez con esto. Si falta, la app enseña OpenTopoMap desde internet (y guarda cada trozo que se ve, en `biodata-mapa.db`).
- **Qué trae**: el mundo de lejos (z0–4), la India (z0–8) y, con todo el detalle (z15, las casas), Vraja, Navadvīpa y Gauḍa, Kolkata, Purī y 5 km alrededor de cada uno de los demás tīrthas (`zonas.mjs`). Un tīrtha nuevo muy lejos de los demás: hacerlo otra vez.
- **Fuentes** (dejan recortar y descargar una zona): Protomaps, de OpenStreetMap (ODbL: poner «© OpenStreetMap»); Mapterhorn, de Copernicus GLO-30 (el relieve). A OpenTopoMap no se le puede descargar en masa: solo lo que se va viendo.

## Los pasos (unos 5 minutos)
1. Una carpeta vacía, con `pmtiles.exe` (github.com/protomaps/go-pmtiles, «releases») y `npm i pmtiles sharp d3-contour`.
2. `node --no-warnings zonas.mjs <copia de biodata.db>` → `zonas.json`.
3. El mapa de un día reciente (`https://build-metadata.protomaps.dev/builds.json`; hoy, 20261230):
   - `pmtiles extract https://build.protomaps.com/<día>.pmtiles zonas.pmtiles --region=zonas.json --maxzoom=15`
   - `… india.pmtiles --bbox=68,6,97.5,35.6 --maxzoom=8` · `… mundo.pmtiles --bbox=-179.9,-60,179.9,75 --maxzoom=4`
   - `pmtiles extract https://download.mapterhorn.com/planet.pmtiles relieve.pmtiles --region=zonas.json --maxzoom=12`
4. `node --no-warnings hace.mjs <carpeta> <salida>/biodata-topo.db` (3 minutos), y copiarlo al lado de la base con la app cerrada.
