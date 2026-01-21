'use client';

/**
 * Provider Selector Component
 *
 * Allows users to select which video provider to use for generation.
 * Displays credit cost per minute and quality tier for each provider.
 */

import { useState } from 'react';
import { PROVIDER_PRICING, PricingProvider } from '@/lib/pricing';

interface ProviderOption {
  id: PricingProvider;
  name: string;
  qualityLabel: string;
  creditsPerMinute: number;
  description: string;
}

const providerOptions: ProviderOption[] = [
  {
    id: 'ltx',
    name: 'LTX Video',
    qualityLabel: 'Standard Quality',
    creditsPerMinute: PROVIDER_PRICING.ltx.creditMultiplier,
    description: 'Fast generation, good for drafts and previews',
  },
  {
    id: 'veo',
    name: 'Google Veo',
    qualityLabel: 'High Quality',
    creditsPerMinute: PROVIDER_PRICING.veo.creditMultiplier,
    description: 'Professional quality, great for final renders',
  },
  {
    id: 'sora',
    name: 'OpenAI Sora',
    qualityLabel: 'Premium Quality',
    creditsPerMinute: PROVIDER_PRICING.sora.creditMultiplier,
    description: 'Cinematic quality, best for hero content',
  },
  {
    id: 'sora-pro',
    name: 'OpenAI Sora Pro',
    qualityLabel: 'Ultra Premium',
    creditsPerMinute: PROVIDER_PRICING['sora-pro'].creditMultiplier,
    description: 'Maximum quality and detail',
  },
];

interface ProviderSelectorProps {
  value: PricingProvider;
  onChange: (provider: PricingProvider) => void;
  disabled?: boolean;
}

export function ProviderSelector({ value, onChange, disabled }: ProviderSelectorProps) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">
        Video Provider
      </label>
      <div className="space-y-2">
        {providerOptions.map((option) => (
          <label
            key={option.id}
            className={`
              relative flex items-start p-4 border rounded-lg cursor-pointer transition-colors
              ${value === option.id
                ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                : 'border-gray-200 hover:border-gray-300 bg-white'
              }
              ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}
          >
            <div className="flex items-center h-5">
              <input
                type="radio"
                name="provider"
                value={option.id}
                checked={value === option.id}
                onChange={() => onChange(option.id)}
                disabled={disabled}
                className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
              />
            </div>
            <div className="ml-3 flex-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900">{option.name}</span>
                  <span className={`
                    text-xs px-2 py-0.5 rounded-full
                    ${option.id === 'ltx' ? 'bg-gray-100 text-gray-600' : ''}
                    ${option.id === 'veo' ? 'bg-green-100 text-green-700' : ''}
                    ${option.id === 'sora' ? 'bg-purple-100 text-purple-700' : ''}
                    ${option.id === 'sora-pro' ? 'bg-amber-100 text-amber-700' : ''}
                  `}>
                    {option.qualityLabel}
                  </span>
                </div>
                <span className="text-sm font-medium text-gray-600">
                  {option.creditsPerMinute} credit{option.creditsPerMinute !== 1 ? 's' : ''}/min
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-500">{option.description}</p>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
}

export default ProviderSelector;
