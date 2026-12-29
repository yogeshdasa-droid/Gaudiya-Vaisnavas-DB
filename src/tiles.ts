// The satellite pictures of the maps (Esri World Imagery): squares numbered from the top left corner of the world, twice as
// many on each side at every zoom. They come through the app (tiles.rs): kept on the disk once seen, from the internet only
// the first time.

/** where one of them is asked for */
export const tileUrl = (z: number, x: number, y: number) =>
  navigator.userAgent.includes("Windows") ? `http://bio.localhost/tile/${z}/${x}/${y}` : `bio://localhost/tile/${z}/${x}/${y}`;

/** a longitude and a latitude as a part of the world drawn as one square (0 to 1; Web Mercator) */
export const worldX = (lon: number) => (lon + 180) / 360;
export const worldY = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};
export const lonAt = (x: number) => x * 360 - 180;
export const latAt = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
