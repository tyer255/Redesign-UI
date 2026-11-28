import React from 'react';
import { Cloud, CloudRain, Moon, Snowflake, Sun, Sunset, Wind } from 'lucide-react';
import {
  WEATHER_PRESETS,
  getWeatherOptionsForTheater,
  type AirMap,
  type GameMode,
  type TimeOfDay,
  type WeatherMode,
} from '../game/types';

interface EnvironmentWeatherPanelProps {
  gameMode: GameMode;
  map: AirMap;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  onChangeTimeOfDay: (next: TimeOfDay) => void;
  onChangeWeather: (next: WeatherMode) => void;
}

function WeatherIcon({ mode }: { mode: WeatherMode }) {
  switch (mode) {
    case 'light_snow':
    case 'heavy_snow':
      return <Snowflake className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />;
    case 'light_wind':
    case 'sandstorm':
      return <Wind className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'storm':
      return <CloudRain className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />;
    case 'overcast':
      return <Cloud className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />;
    case 'dusk':
      return <Sunset className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />;
    default:
      return <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />;
  }
}

export const EnvironmentWeatherPanel: React.FC<EnvironmentWeatherPanelProps> = ({
  gameMode,
  map,
  timeOfDay,
  weather,
  onChangeTimeOfDay,
  onChangeWeather,
}) => {
  const weatherOptions = getWeatherOptionsForTheater(gameMode, map);

  return (
    <div className="space-y-2.5">
      {/* DAY MODE / NIGHT MODE Visual Preview Selector */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Time of Day &amp; Lighting
          </span>
          <span className="font-mono-hud text-[10px] text-amber-400 uppercase">
            {timeOfDay === 'night' ? 'Moonlit Night Ops' : 'Daylight Sortie'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {/* DAY MODE Visual Card */}
          <button
            type="button"
            data-testid="env-mode-day"
            onClick={() => onChangeTimeOfDay('day')}
            className={`relative overflow-hidden rounded border text-left p-2 transition-colors cursor-pointer ${
              timeOfDay === 'day'
                ? 'border-amber-400 ring-1 ring-amber-400/60 bg-slate-800/95'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            {/* Visual Sky Preview Band */}
            <div
              className="h-6 rounded-sm mb-1.5 relative overflow-hidden border border-white/10"
              style={{ background: 'linear-gradient(180deg, #1b5ea8 0%, #5ca9e6 60%, #cfe8fa 100%)' }}
              aria-hidden="true"
            >
              <div className="absolute right-2.5 top-1 w-3 h-3 rounded-full bg-amber-100 shadow-[0_0_8px_#fef08a]" />
              <div className="absolute left-2 bottom-0.5 w-7 h-1.5 rounded-full bg-white/65" />
            </div>
            <div className="flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="font-display text-[11px] font-bold tracking-wider text-slate-100">DAY MODE</span>
            </div>
            <div className="text-[9.5px] text-slate-400 truncate mt-0.5">Sunlit skies &amp; clear horizon</div>
          </button>

          {/* NIGHT MODE Visual Card */}
          <button
            type="button"
            data-testid="env-mode-night"
            onClick={() => onChangeTimeOfDay('night')}
            className={`relative overflow-hidden rounded border text-left p-2 transition-colors cursor-pointer ${
              timeOfDay === 'night'
                ? 'border-sky-400 ring-1 ring-sky-400/60 bg-indigo-950/90'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            {/* Starry Night + Moon + Milky Way Visual Preview Band */}
            <div
              className="h-6 rounded-sm mb-1.5 relative overflow-hidden border border-indigo-400/20"
              style={{ background: 'linear-gradient(180deg, #030714 0%, #0d183b 65%, #232d59 100%)' }}
              aria-hidden="true"
            >
              {/* Milky Way diagonal shimmer */}
              <div
                className="absolute inset-0 opacity-45"
                style={{ background: 'linear-gradient(155deg, transparent 22%, rgba(165,190,255,0.42) 50%, transparent 78%)' }}
              />
              {/* Crisp Moon disc */}
              <div className="absolute right-2.5 top-1 w-3 h-3 rounded-full bg-slate-100 shadow-[0_0_7px_#bae6fd]" />
              {/* Tiny starlight points */}
              <div className="absolute left-2 top-1.5 w-0.5 h-0.5 rounded-full bg-white" />
              <div className="absolute left-6 top-3 w-0.5 h-0.5 rounded-full bg-sky-200" />
              <div className="absolute left-11 top-1 w-0.5 h-0.5 rounded-full bg-white" />
              <div className="absolute left-16 top-2.5 w-0.5 h-0.5 rounded-full bg-indigo-200" />
            </div>
            <div className="flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              <span className="font-display text-[11px] font-bold tracking-wider text-slate-100">NIGHT MODE</span>
            </div>
            <div className="text-[9.5px] text-slate-400 truncate mt-0.5">Full moon, stars &amp; Milky Way</div>
          </button>
        </div>
      </div>

      {/* Theater-Aware Weather Conditions */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            {gameMode === 'air' && map === 'snow'
              ? 'Snowfall Weather'
              : gameMode === 'air' && map === 'desert'
                ? 'Desert Weather'
                : 'Weather Conditions'}
          </span>
          <span className="font-mono-hud text-[10px] text-slate-300">
            {WEATHER_PRESETS[weather]?.label ?? 'Clear Skies'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {weatherOptions.map((w) => {
            const preset = WEATHER_PRESETS[w];
            const active = weather === w;
            return (
              <button
                key={w}
                type="button"
                data-testid={`env-weather-${w}`}
                onClick={() => onChangeWeather(w)}
                className={`min-h-[48px] sm:min-h-0 px-2.5 sm:px-2 py-2 sm:py-1.5 rounded-lg sm:rounded border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-800 border-amber-400/85 text-white'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <WeatherIcon mode={w} />
                  <span className="text-[11px] font-semibold leading-tight truncate">{preset.label}</span>
                </div>
                <div className="text-[9.5px] text-slate-400 truncate mt-0.5">{preset.shortDesc}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
