import { json } from "./feeds";
import { createPoll } from "./resource";

/** Conditions over the Thessaloniki seafront, from Open-Meteo. */
export interface Weather {
  text: string;
  /** °C */
  temperature: number;
  /** 0 to 1 */
  cloud: number;
  /** 0 to 1, how hard it is coming down. */
  rain: number;
  snow: number;
  fog: boolean;
  thunder: boolean;
  /** km/h */
  wind: number;
  /** Degrees the wind blows from. */
  windFrom: number;
  /** Metres, or null when the sea model has nothing. */
  waves: number | null;
}

type Fall = [text: string, rain?: number, snow?: number];

/** WMO weather codes. */
const CODES: Record<number, Fall> = {
  0: ["clear"],
  1: ["mostly clear"],
  2: ["partly cloudy"],
  3: ["overcast"],
  45: ["foggy"],
  48: ["freezing fog"],
  51: ["light drizzle", 0.15],
  53: ["drizzle", 0.22],
  55: ["heavy drizzle", 0.32],
  56: ["freezing drizzle", 0.18],
  57: ["freezing drizzle", 0.32],
  61: ["light rain", 0.35],
  63: ["rain", 0.6],
  65: ["heavy rain", 1],
  66: ["freezing rain", 0.35],
  67: ["freezing rain", 0.8],
  71: ["light snow", 0, 0.35],
  73: ["snow", 0, 0.65],
  75: ["heavy snow", 0, 1],
  77: ["snow grains", 0, 0.3],
  80: ["light showers", 0.4],
  81: ["showers", 0.65],
  82: ["violent showers", 1],
  85: ["snow showers", 0, 0.5],
  86: ["heavy snow showers", 0, 1],
  95: ["thunderstorm", 0.8],
  96: ["thunderstorm with hail", 0.9],
  99: ["thunderstorm with hail", 1],
};

const FORECAST =
  "https://api.open-meteo.com/v1/forecast?latitude=40.63&longitude=22.94&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m";
const MARINE =
  "https://marine-api.open-meteo.com/v1/marine?latitude=40.6&longitude=22.9&current=wave_height";

export const weather = createPoll<Weather>(async () => {
  const [{ current: c }, waves] = await Promise.all([
    json<{
      current: {
        temperature_2m: number;
        weather_code: number;
        cloud_cover: number;
        wind_speed_10m: number;
        wind_direction_10m: number;
      };
    }>(FORECAST),
    // The sky is still worth showing without the sea
    json<{ current: { wave_height: number | null } }>(MARINE).then(
      (d) => d.current.wave_height,
      () => null,
    ),
  ]);
  const [text, rain = 0, snow = 0] = CODES[c.weather_code] ?? ["unsettled"];
  return {
    text,
    rain,
    snow,
    temperature: c.temperature_2m,
    cloud: c.cloud_cover / 100,
    fog: c.weather_code === 45 || c.weather_code === 48,
    thunder: c.weather_code >= 95,
    wind: c.wind_speed_10m,
    windFrom: c.wind_direction_10m,
    waves,
  };
}, 900_000);

/** How hard the wind blows left to right, in km/h, looking southwest over the gulf. */
export const windAcross = ({ wind, windFrom }: Weather) => wind * Math.cos(((windFrom - 135) * Math.PI) / 180);

const POINTS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];

/** The view outside as one sentence. */
export function describeWeather({ text, wind, windFrom, waves }: Weather) {
  const speed = Math.round(wind);
  const air = speed < 1 ? "no wind" : `the wind from the ${POINTS[Math.round(windFrom / 45) % 8]} at ${speed}\u00a0km/h`;
  const sea = waves === null ? "" : waves < 0.1 ? " and a flat sea" : ` and ${waves.toFixed(1)}\u00a0m waves`;
  return `${text[0].toUpperCase()}${text.slice(1)} in Thessaloniki, with ${air}${sea}.`;
}
