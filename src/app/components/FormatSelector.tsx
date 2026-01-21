'use client';

import { AspectRatio, Resolution, ASPECT_RATIOS, RESOLUTIONS, getExportFormat } from '@/lib/exportFormats';

export interface FormatConfig {
  aspectRatio: AspectRatio;
  resolution: Resolution;
}

interface FormatSelectorProps {
  value: FormatConfig;
  onChange: (config: FormatConfig) => void;
}

export function FormatSelector({ value, onChange }: FormatSelectorProps) {
  const exportFormat = getExportFormat(value);

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Export Format</h3>

      {/* Aspect Ratio Selector */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Aspect Ratio
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(Object.entries(ASPECT_RATIOS) as [AspectRatio, { label: string; description: string; icon: string }][]).map(
            ([ratio, { label, description, icon }]) => (
              <button
                key={ratio}
                onClick={() => onChange({ ...value, aspectRatio: ratio })}
                className={`p-3 rounded-lg border text-center transition-colors ${
                  value.aspectRatio === ratio
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
                }`}
              >
                <div className="text-2xl mb-1">{icon}</div>
                <div className="text-sm font-medium text-gray-900 dark:text-white">{label}</div>
                <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">{description}</div>
              </button>
            )
          )}
        </div>
      </div>

      {/* Resolution Selector */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Resolution
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(Object.entries(RESOLUTIONS) as [Resolution, { label: string }][]).map(([res, { label }]) => (
            <button
              key={res}
              onClick={() => onChange({ ...value, resolution: res })}
              className={`p-3 rounded-lg border text-center transition-colors ${
                value.resolution === res
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
              }`}
            >
              <div className="text-sm font-medium text-gray-900 dark:text-white">{label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Format Preview */}
      <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Export Settings</div>
        <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-400">
          <div>
            <span className="font-medium">Dimensions:</span> {exportFormat.width} × {exportFormat.height}
          </div>
          <div>
            <span className="font-medium">Aspect Ratio:</span> {exportFormat.aspectRatio}
          </div>
          <div>
            <span className="font-medium">Codec:</span> H.264 (MP4)
          </div>
          <div>
            <span className="font-medium">Frame Rate:</span> {exportFormat.fps} fps
          </div>
        </div>
      </div>

      <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
        <div className="text-xs text-blue-700 dark:text-blue-300">
          💡 Tip: You can export the same campaign in multiple formats. Each export creates a separate video file.
        </div>
      </div>
    </div>
  );
}
