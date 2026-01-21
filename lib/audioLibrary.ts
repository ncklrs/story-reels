export interface AudioTrack {
  id: string;
  name: string;
  category: 'upbeat' | 'calm' | 'corporate' | 'energetic' | 'ambient';
  duration: number; // seconds
  url: string; // Placeholder URLs - would be replaced with actual CDN URLs
  waveformUrl?: string; // URL to waveform image
  license: string;
}

// Royalty-free audio library
// Note: These are placeholder URLs. In production, replace with actual royalty-free tracks
// from services like Epidemic Sound, Artlist, or your own licensed library
export const AUDIO_LIBRARY: AudioTrack[] = [
  {
    id: 'upbeat-1',
    name: 'Sunny Days',
    category: 'upbeat',
    duration: 120,
    url: 'https://example.com/audio/sunny-days.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'upbeat-2',
    name: 'Happy Vibes',
    category: 'upbeat',
    duration: 90,
    url: 'https://example.com/audio/happy-vibes.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'calm-1',
    name: 'Peaceful Morning',
    category: 'calm',
    duration: 150,
    url: 'https://example.com/audio/peaceful-morning.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'calm-2',
    name: 'Gentle Breeze',
    category: 'calm',
    duration: 110,
    url: 'https://example.com/audio/gentle-breeze.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'corporate-1',
    name: 'Professional Theme',
    category: 'corporate',
    duration: 100,
    url: 'https://example.com/audio/professional-theme.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'corporate-2',
    name: 'Business Success',
    category: 'corporate',
    duration: 95,
    url: 'https://example.com/audio/business-success.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'energetic-1',
    name: 'Power Drive',
    category: 'energetic',
    duration: 105,
    url: 'https://example.com/audio/power-drive.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'energetic-2',
    name: 'Action Packed',
    category: 'energetic',
    duration: 85,
    url: 'https://example.com/audio/action-packed.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'ambient-1',
    name: 'Atmospheric',
    category: 'ambient',
    duration: 180,
    url: 'https://example.com/audio/atmospheric.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'ambient-2',
    name: 'Dreamy Soundscape',
    category: 'ambient',
    duration: 160,
    url: 'https://example.com/audio/dreamy-soundscape.mp3',
    license: 'Royalty-free',
  },
  {
    id: 'upbeat-3',
    name: 'Feel Good',
    category: 'upbeat',
    duration: 115,
    url: 'https://example.com/audio/feel-good.mp3',
    license: 'Royalty-free',
  },
];

export const AUDIO_CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'upbeat', label: 'Upbeat' },
  { value: 'calm', label: 'Calm' },
  { value: 'corporate', label: 'Corporate' },
  { value: 'energetic', label: 'Energetic' },
  { value: 'ambient', label: 'Ambient' },
] as const;

export function getTrackById(id: string): AudioTrack | undefined {
  return AUDIO_LIBRARY.find((track) => track.id === id);
}

export function getTracksByCategory(category: string): AudioTrack[] {
  if (!category) return AUDIO_LIBRARY;
  return AUDIO_LIBRARY.filter((track) => track.category === category);
}
