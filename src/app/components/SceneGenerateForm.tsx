'use client';

import { useState, useEffect, useMemo } from 'react';
import { ShopifyProduct } from '@/lib/types';
import {
  getAllTemplates,
  getTemplateCategories,
  UGCSceneTemplate,
} from '@/lib/ugcTemplates';
import { calculateCreditCost, PricingProvider } from '@/lib/pricing';

interface SceneGenerateFormProps {
  product: ShopifyProduct;
  onGenerationComplete: (jobId: string) => void;
}

export function SceneGenerateForm({ product, onGenerationComplete }: SceneGenerateFormProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<UGCSceneTemplate | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [provider, setProvider] = useState<'sora' | 'veo' | 'ltx'>('ltx');
  const [duration, setDuration] = useState<4 | 8 | 12>(8);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableCredits, setAvailableCredits] = useState<number | null>(null);
  const [loadingCredits, setLoadingCredits] = useState(true);

  // Fetch credit balance
  useEffect(() => {
    async function fetchBalance() {
      try {
        setLoadingCredits(true);
        const response = await fetch('/api/credits/balance');
        if (response.ok) {
          const data = await response.json();
          setAvailableCredits(data.availableCredits);
        }
      } catch (err) {
        console.error('Failed to fetch credit balance:', err);
      } finally {
        setLoadingCredits(false);
      }
    }
    fetchBalance();
  }, []);

  // Calculate estimated credit cost
  const estimatedCredits = useMemo(() => {
    const pricingProvider: PricingProvider = provider === 'sora' ? 'sora' : provider as PricingProvider;
    return calculateCreditCost(pricingProvider, duration);
  }, [provider, duration]);

  // Check if user has sufficient credits
  const hasInsufficientCredits = availableCredits !== null && availableCredits < estimatedCredits;

  const categories = getTemplateCategories();
  const allTemplates = getAllTemplates();
  const filteredTemplates = selectedCategory
    ? allTemplates.filter((t) => t.category === selectedCategory)
    : allTemplates;

  const generatePrompt = (template: UGCSceneTemplate): string => {
    let prompt = template.action;

    // Replace product placeholders
    prompt = prompt.replace(/\{product\.title\}/g, product.title);
    prompt = prompt.replace(/\{product\.vendor\}/g, product.vendor || 'premium brand');
    prompt = prompt.replace(
      /\{product\.description\}/g,
      product.description?.slice(0, 100) || 'high-quality product'
    );
    prompt = prompt.replace(
      /\{product\.productType\}/g,
      product.productType || 'product'
    );

    // Add camera hint
    prompt += ` ${template.cameraHint}`;

    return prompt;
  };

  const previewPrompt = selectedTemplate ? generatePrompt(selectedTemplate) : '';

  const handleGenerate = async () => {
    if (!selectedTemplate) {
      setError('Please select a template');
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const response = await fetch(`/api/products/${product.id}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateId: selectedTemplate.id,
          provider,
          duration,
          prompt: previewPrompt,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate video');
      }

      const data = await response.json();
      onGenerationComplete(data.jobId);
    } catch (err: any) {
      console.error('Failed to generate video:', err);
      setError(err.message);
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Category
        </label>
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setSelectedTemplate(null);
          }}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.key} value={cat.key}>
              {cat.label} ({cat.count})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Template
        </label>
        <div className="grid grid-cols-1 gap-3 max-h-96 overflow-y-auto">
          {filteredTemplates.map((template) => (
            <button
              key={template.id}
              onClick={() => setSelectedTemplate(template)}
              className={`text-left p-4 border rounded-lg transition-colors ${
                selectedTemplate?.id === template.id
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-medium text-gray-900 dark:text-white">
                  {template.name}
                </h3>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {template.duration}s
                </span>
              </div>
              {template.description && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  {template.description}
                </p>
              )}
              <p className="text-xs text-gray-500 dark:text-gray-500 line-clamp-2">
                {template.action.slice(0, 120)}...
              </p>
            </button>
          ))}
        </div>
      </div>

      {selectedTemplate && (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Generated Prompt Preview
          </label>
          <div className="p-4 bg-gray-50 dark:bg-gray-900/50 border border-gray-300 dark:border-gray-600 rounded-lg">
            <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
              {previewPrompt}
            </p>
            <div className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              <span className="font-medium">Character count:</span> {previewPrompt.length} / 1000
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            AI Provider
          </label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as 'sora' | 'veo' | 'ltx')}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          >
            <option value="ltx">LTX (Standard - 1 credit/min)</option>
            <option value="veo">Veo (High Quality - 1 credit/min)</option>
            <option value="sora">Sora (Premium - 5 credits/min)</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Duration
          </label>
          <select
            value={duration}
            onChange={(e) => setDuration(parseInt(e.target.value) as 4 | 8 | 12)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          >
            <option value="4">4 seconds</option>
            <option value="8">8 seconds</option>
            {provider === 'sora' && <option value="12">12 seconds</option>}
          </select>
        </div>
      </div>

      {/* Credit Cost Preview */}
      <div className={`p-4 rounded-lg border ${
        hasInsufficientCredits
          ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'
          : 'bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Estimated cost:
            </span>
            <span className="ml-2 text-lg font-semibold text-gray-900 dark:text-white">
              {estimatedCredits} credit{estimatedCredits !== 1 ? 's' : ''}
            </span>
          </div>
          {availableCredits !== null && (
            <div className="text-sm text-gray-500 dark:text-gray-400">
              Available: {availableCredits.toFixed(1)} credits
            </div>
          )}
        </div>
        {hasInsufficientCredits && (
          <div className="mt-2 flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span className="text-sm">
              Insufficient credits. Need {(estimatedCredits - (availableCredits || 0)).toFixed(1)} more.{' '}
              <a href="/credits/buy" className="underline font-medium hover:no-underline">
                Buy credits
              </a>
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {product.images.length > 0 ? (
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-green-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <span>
                {provider === 'sora'
                  ? '1 product image will be used'
                  : `Up to ${Math.min(3, product.images.length)} product images will be used`}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-yellow-600 dark:text-yellow-500">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>No product images available</span>
            </div>
          )}
        </div>

        <button
          onClick={handleGenerate}
          disabled={!selectedTemplate || generating || product.images.length === 0 || hasInsufficientCredits}
          className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {generating ? (
            <>
              <svg
                className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Generating...
            </>
          ) : (
            <>
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
              Generate Video
            </>
          )}
        </button>
      </div>
    </div>
  );
}
