"use client";

type ThresholdSliderProps = {
  value: number;
  onChange(value: number): void;
};

export default function ThresholdSlider({ value, onChange }: ThresholdSliderProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Low threshold</h3>
          <p className="text-sm text-slate-600">
            Items at or below this remaining percent (with confident volume estimates) will be marked as low.
          </p>
        </div>
        <span className="text-2xl font-bold text-accent">
          {(value * 100).toFixed(0)}%
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={0.5}
        step={0.01}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-6 w-full accent-accent"
      />
      <div className="mt-2 flex justify-between text-xs font-medium text-slate-500">
        <span>0%</span>
        <span>50%</span>
      </div>
    </div>
  );
}
