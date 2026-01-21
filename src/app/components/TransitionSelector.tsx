'use client';

import { useState } from 'react';
import { TransitionType, TransitionConfig } from '@/lib/types';

interface TransitionSelectorProps {
  value: TransitionConfig;
  onChange: (config: TransitionConfig) => void;
  sceneIndex: number;
}

const TRANSITION_OPTIONS: Array<{
  type: TransitionType;
  label: string;
  description: string;
  icon: string;
}> = [
  {
    type: 'none',
    label: 'None',
    description: 'Direct cut',
    icon: '⬛',
  },
  {
    type: 'crossfade',
    label: 'Crossfade',
    description: 'Fade between scenes',
    icon: '⚪',
  },
  {
    type: 'wipe-left',
    label: 'Wipe Left',
    description: 'Wipe from right to left',
    icon: '◀',
  },
  {
    type: 'wipe-right',
    label: 'Wipe Right',
    description: 'Wipe from left to right',
    icon: '▶',
  },
  {
    type: 'slide-up',
    label: 'Slide Up',
    description: 'Slide from bottom to top',
    icon: '▲',
  },
  {
    type: 'slide-down',
    label: 'Slide Down',
    description: 'Slide from top to bottom',
    icon: '▼',
  },
  {
    type: 'zoom',
    label: 'Zoom',
    description: 'Zoom transition',
    icon: '🔍',
  },
];

export function TransitionSelector({ value, onChange, sceneIndex }: TransitionSelectorProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const selectedOption = TRANSITION_OPTIONS.find((opt) => opt.type === value.type) || TRANSITION_OPTIONS[0];

  const handleTypeChange = (type: TransitionType) => {
    onChange({
      ...value,
      type,
    });
    setIsExpanded(false);
  };

  const handleDurationChange = (durationSeconds: number) => {
    onChange({
      ...value,
      durationSeconds,
    });
  };

  return (
    <div className="my-4 mx-4 border-l-2 border-gray-300 dark:border-gray-600 pl-4">
      <div className="flex items-center gap-2 mb-2">
        <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
        </svg>
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          Transition to Scene {sceneIndex + 2}
        </span>
      </div>

      <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">
        {/* Type Selector */}
        <div className="mb-3">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full flex items-center justify-between p-2 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-lg">{selectedOption.icon}</span>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedOption.label}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {selectedOption.description}
                </div>
              </div>
            </div>
            <svg
              className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {isExpanded && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TRANSITION_OPTIONS.map((option) => (
                <button
                  key={option.type}
                  onClick={() => handleTypeChange(option.type)}
                  className={`p-2 rounded-lg border transition-colors text-left ${
                    value.type === option.type
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-base">{option.icon}</span>
                    <span className="text-xs font-medium text-gray-900 dark:text-white">
                      {option.label}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {option.description}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Duration Slider */}
        {value.type !== 'none' && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                Duration
              </label>
              <span className="text-xs text-gray-600 dark:text-gray-400">
                {value.durationSeconds.toFixed(2)}s
              </span>
            </div>
            <input
              type="range"
              min="0.25"
              max="1.0"
              step="0.05"
              value={value.durationSeconds}
              onChange={(e) => handleDurationChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer slider"
            />
            <div className="flex justify-between text-xs text-gray-400 dark:text-gray-500 mt-1">
              <span>0.25s</span>
              <span>1.0s</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
