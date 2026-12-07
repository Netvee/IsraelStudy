/**
 * Free, key-less, label-free ("mute") base maps.
 * All were tested to load correctly; each declares the deepest zoom the server really has
 * (maxNativeZoom), beyond which Leaflet upscales instead of requesting empty tiles.
 */
export interface BaseLayer {
  id: string;
  label: string;
  url: string;
  attribution: string;
  maxNativeZoom: number;
}

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';

export const BASE_LAYERS: BaseLayer[] = [
  {
    id: 'relief',
    label: 'תבליט',
    url: `${ESRI}/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}`,
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri',
    maxNativeZoom: 13,
  },
  {
    id: 'ocean',
    label: 'מפה כללית',
    url: `${ESRI}/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}`,
    attribution: 'Tiles &copy; Esri &mdash; Sources: GEBCO, NOAA, CHS, Garmin, HERE, and others',
    maxNativeZoom: 10,
  },
  {
    id: 'satellite',
    label: 'לוויין',
    url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxNativeZoom: 17,
  },
];

export const DEFAULT_LAYER_ID = 'relief';

export const getBaseLayer = (id: string | null | undefined) =>
  BASE_LAYERS.find((l) => l.id === id) ?? BASE_LAYERS[0];
