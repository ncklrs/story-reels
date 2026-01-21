'use client';

import { useState, useRef, useEffect } from 'react';
import { AUDIO_LIBRARY, AUDIO_CATEGORIES, AudioTrack } from '@/lib/audioLibrary';

export interface AudioConfig {
  trackId?: string;
  url?: string; // For custom uploads
  volume: number; // 0-100
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  customUpload: boolean;
}

interface AudioPickerProps {
  value: AudioConfig;
  onChange: (config: AudioConfig) => void;
  videoDuration?: number; // Total video duration for preview
}

export function AudioPicker({ value, onChange, videoDuration = 30 }: AudioPickerProps) {
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredTracks = categoryFilter
    ? AUDIO_LIBRARY.filter((t) => t.category === categoryFilter)
    : AUDIO_LIBRARY;

  useEffect(() => {
    if (value.trackId) {
      const track = AUDIO_LIBRARY.find((t) => t.id === value.trackId);
      setSelectedTrack(track || null);
    }
  }, [value.trackId]);

  const handleTrackSelect = (track: AudioTrack) => {
    setSelectedTrack(track);
    onChange({
      ...value,
      trackId: track.id,
      url: track.url,
      customUpload: false,
    });
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const handlePlayPause = () => {
    if (!audioRef.current || !selectedTrack) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = value.volume / 100;
    }
  }, [value.volume]);

  const handleVolumeChange = (volume: number) => {
    onChange({ ...value, volume });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('audio/')) {
      setUploadError('Please upload a valid audio file (MP3, WAV, etc.)');
      return;
    }

    // Validate file size (max 50MB)
    if (file.size > 50 * 1024 * 1024) {
      setUploadError('File size must be less than 50MB');
      return;
    }

    setUploadError(null);

    // In production, this would upload to R2/S3 and get a URL
    // For now, we'll create a local object URL
    const url = URL.createObjectURL(file);

    onChange({
      ...value,
      url,
      trackId: undefined,
      customUpload: true,
    });

    setSelectedTrack({
      id: 'custom',
      name: file.name,
      category: 'ambient',
      duration: 0,
      url,
      license: 'Custom Upload',
    });

    setIsPlaying(false);
  };

  const handleRemoveAudio = () => {
    onChange({
      volume: 80,
      fadeIn: 1,
      fadeOut: 2,
      customUpload: false,
    });
    setSelectedTrack(null);
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Background Audio</h3>
        <div className="flex gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 text-sm font-medium"
          >
            Upload Custom
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>

      {uploadError && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
          {uploadError}
        </div>
      )}

      {/* Selected Track Preview */}
      {selectedTrack && (
        <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <div className="flex-1">
              <div className="font-medium text-gray-900 dark:text-white">
                {selectedTrack.name}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {value.customUpload ? 'Custom Upload' : selectedTrack.category}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handlePlayPause}
                className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>
              <button
                onClick={handleRemoveAudio}
                className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                title="Remove"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Audio Controls */}
          <div className="space-y-3">
            {/* Volume */}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                Volume: {value.volume}%
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={value.volume}
                onChange={(e) => handleVolumeChange(parseInt(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Fade In/Out */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Fade In (s)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={value.fadeIn}
                  onChange={(e) =>
                    onChange({ ...value, fadeIn: parseFloat(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Fade Out (s)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={value.fadeOut}
                  onChange={(e) =>
                    onChange({ ...value, fadeOut: parseFloat(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>

            {/* Waveform Preview */}
            <div className="h-16 bg-gray-100 dark:bg-gray-900 rounded-lg flex items-center justify-center">
              <div className="flex items-end gap-1 h-12">
                {[...Array(40)].map((_, i) => (
                  <div
                    key={i}
                    className="w-1 bg-blue-500 rounded-t"
                    style={{
                      height: `${Math.random() * 100}%`,
                      opacity: 0.7,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Hidden audio element for preview */}
          <audio ref={audioRef} src={selectedTrack.url} onEnded={() => setIsPlaying(false)} />
        </div>
      )}

      {/* Track Library */}
      {!selectedTrack && (
        <div>
          <div className="mb-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              {AUDIO_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto">
            {filteredTracks.map((track) => (
              <button
                key={track.id}
                onClick={() => handleTrackSelect(track)}
                className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 text-left transition-colors"
              >
                <div className="font-medium text-sm text-gray-900 dark:text-white">
                  {track.name}
                </div>
                <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                  {track.category} • {track.duration}s
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
