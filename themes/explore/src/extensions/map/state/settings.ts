// What a map says about itself in its .materials.bin.json: where on it the game is played, and its light.

/** x and z, as the file has them */
export interface Bounds {
  low: number[];
  high: number[];
}

/** the light on a map. The pictures painted for it have the light that comes from all around, and in their
 *  alpha where the sun gets through */
export interface Light {
  /** what the painted light is multiplied with */
  scale: number;
  /** the sun's colour, as bright as it is */
  sun: number[];
  /** towards the sun, one long */
  direction: number[];
}

export interface Settings {
  /** where the game is played, undefined when the map does not say */
  bounds: Bounds | undefined;
  light: Light;
}

interface LightJson {
  __type?: string;
  lightMapColorScale?: number;
  sunColor?: number[];
  sunDirection?: number[];
  SunIntensityScale?: number;
}

interface ContainerJson {
  __type?: string;
  boundsMin?: number[];
  boundsMax?: number[];
  components?: (LightJson | null)[];
  items?: Record<string, LightJson | null>;
}

export function readSettings(bin: Record<string, unknown>): Settings {
  const objects = Object.values(bin) as (ContainerJson | null)[];
  const container = objects.find((object) => object?.__type === "MapContainer");
  const { boundsMin = [0, 0], boundsMax } = container ?? {};

  // a volume has the light of the place it surrounds, and goes before the sun's: a TFT arena has one
  const volume = objects
    .flatMap((object) => (object?.items ? Object.values(object.items) : []))
    .find((item) => item?.__type === "MapLightingVolume");
  const sun = container?.components?.find((part) => part?.__type === "MapSunProperties");
  return {
    bounds: boundsMax && { low: boundsMin, high: boundsMax },
    light: lightOf(volume ?? sun ?? {}),
  };
}

/** what is not there is the game's own default */
function lightOf({
  lightMapColorScale = 1,
  sunColor = [1, 1, 1],
  sunDirection = [0, 1, 1],
  SunIntensityScale: strength = 1,
}: LightJson): Light {
  const length = Math.hypot(...sunDirection) || 1;
  return {
    scale: lightMapColorScale,
    sun: sunColor.slice(0, 3).map((part) => part * strength),
    direction: sunDirection.map((part) => part / length),
  };
}
