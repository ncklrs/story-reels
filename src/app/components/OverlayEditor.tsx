'use client';

import { useState } from 'react';
import {
  CampaignOverlay,
  CampaignScene,
  OverlayType,
  OverlayPosition,
  OverlayAnimation,
  ShopifyProduct,
} from '@/lib/types';

interface OverlayEditorProps {
  scenes: CampaignScene[];
  overlays: CampaignOverlay[];
  product?: ShopifyProduct;
  onChange: (overlays: CampaignOverlay[]) => void;
}

const WEB_SAFE_FONTS = [
  'Arial',
  'Arial Black',
  'Courier New',
  'Georgia',
  'Impact',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'Helvetica',
];

const OVERLAY_PRESETS: Record<OverlayType, { label: string; icon: string }> = {
  'product-title': { label: 'Product Title', icon: '📝' },
  'price': { label: 'Price', icon: '💰' },
  'cta': { label: 'Call to Action', icon: '👆' },
  'custom': { label: 'Custom Text', icon: '✏️' },
};

export function OverlayEditor({ scenes, overlays, product, onChange }: OverlayEditorProps) {
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [newOverlayType, setNewOverlayType] = useState<OverlayType>('custom');

  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId);

  const totalDuration = scenes.reduce((sum, s) => sum + s.duration, 0);

  // Calculate scene time ranges for snapping
  const sceneTimeRanges = scenes.reduce((acc, scene, index) => {
    const startTime = index === 0 ? 0 : acc[index - 1].endTime;
    const endTime = startTime + scene.duration;
    acc.push({ sceneId: scene.id, startTime, endTime, name: scene.templateName });
    return acc;
  }, [] as Array<{ sceneId: string; startTime: number; endTime: number; name: string }>);

  const getDefaultTextForType = (type: OverlayType): string => {
    switch (type) {
      case 'product-title':
        return product?.title || '{product.title}';
      case 'price':
        return product
          ? `${product.currency} ${product.price.toFixed(2)}`
          : '{product.price}';
      case 'cta':
        return 'Shop Now';
      case 'custom':
        return 'Your Text Here';
    }
  };

  const handleAddOverlay = () => {
    const newOverlay: CampaignOverlay = {
      id: `overlay-${Date.now()}`,
      type: newOverlayType,
      text: getDefaultTextForType(newOverlayType),
      position: 'bottom',
      style: {
        fontFamily: 'Arial',
        fontSize: 48,
        fontWeight: 'bold',
        color: '#FFFFFF',
        textAlign: 'center',
        lineHeight: 1.2,
      },
      animation: 'fade',
      animationDuration: 0.5,
      background: {
        enabled: true,
        color: '#000000',
        opacity: 0.7,
        padding: 20,
        borderRadius: 8,
      },
      startTime: 0,
      endTime: Math.min(5, totalDuration),
    };

    onChange([...overlays, newOverlay]);
    setSelectedOverlayId(newOverlay.id);
    setShowAddPanel(false);
  };

  const handleUpdateOverlay = (id: string, updates: Partial<CampaignOverlay>) => {
    onChange(overlays.map((o) => (o.id === id ? { ...o, ...updates } : o)));
  };

  const handleDeleteOverlay = (id: string) => {
    onChange(overlays.filter((o) => o.id !== id));
    setSelectedOverlayId(null);
  };

  const handleSnapToScene = (sceneId: string) => {
    if (!selectedOverlay) return;
    const sceneRange = sceneTimeRanges.find((s) => s.sceneId === sceneId);
    if (!sceneRange) return;

    handleUpdateOverlay(selectedOverlay.id, {
      startTime: sceneRange.startTime,
      endTime: sceneRange.endTime,
      sceneId: sceneId,
    });
  };

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
          Overlays ({overlays.length})
        </h3>
        <button
          onClick={() => setShowAddPanel(!showAddPanel)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          + Add Overlay
        </button>
      </div>

      {/* Add Overlay Panel */}
      {showAddPanel && (
        <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
            Select Overlay Type
          </h4>
          <div className="grid grid-cols-2 gap-2 mb-3">
            {(Object.entries(OVERLAY_PRESETS) as [OverlayType, { label: string; icon: string }][]).map(
              ([type, { label, icon }]) => (
                <button
                  key={type}
                  onClick={() => setNewOverlayType(type)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    newOverlayType === type
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
                  }`}
                >
                  <div className="text-lg mb-1">{icon}</div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">{label}</div>
                </button>
              )
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleAddOverlay}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
            >
              Add {OVERLAY_PRESETS[newOverlayType].label}
            </button>
            <button
              onClick={() => setShowAddPanel(false)}
              className="px-4 py-2 bg-gray-300 dark:bg-gray-600 text-gray-800 dark:text-white rounded-lg hover:bg-gray-400 dark:hover:bg-gray-500 text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Overlay List */}
      <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
        {overlays.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
            No overlays added yet
          </p>
        ) : (
          overlays.map((overlay) => (
            <div
              key={overlay.id}
              onClick={() => setSelectedOverlayId(overlay.id)}
              className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                selectedOverlayId === overlay.id
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                    {OVERLAY_PRESETS[overlay.type].icon} {OVERLAY_PRESETS[overlay.type].label}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400 mt-1 truncate">
                    {overlay.text}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                    {overlay.startTime}s - {overlay.endTime}s
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteOverlay(overlay.id);
                  }}
                  className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 ml-2"
                  title="Delete overlay"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Overlay Editor Panel */}
      {selectedOverlay && (
        <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
            Edit Overlay
          </h4>

          {/* Text Content */}
          <div className="mb-3">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Text
            </label>
            <input
              type="text"
              value={selectedOverlay.text}
              onChange={(e) =>
                handleUpdateOverlay(selectedOverlay.id, { text: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            />
          </div>

          {/* Timing */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Start Time (s)
              </label>
              <input
                type="number"
                min={0}
                max={totalDuration}
                step={0.1}
                value={selectedOverlay.startTime}
                onChange={(e) =>
                  handleUpdateOverlay(selectedOverlay.id, {
                    startTime: parseFloat(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                End Time (s)
              </label>
              <input
                type="number"
                min={0}
                max={totalDuration}
                step={0.1}
                value={selectedOverlay.endTime}
                onChange={(e) =>
                  handleUpdateOverlay(selectedOverlay.id, {
                    endTime: parseFloat(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>

          {/* Snap to Scene */}
          <div className="mb-3">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Snap to Scene
            </label>
            <select
              value={selectedOverlay.sceneId || ''}
              onChange={(e) => handleSnapToScene(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="">Manual timing</option>
              {sceneTimeRanges.map((scene) => (
                <option key={scene.sceneId} value={scene.sceneId}>
                  {scene.name} ({scene.startTime}s - {scene.endTime}s)
                </option>
              ))}
            </select>
          </div>

          {/* Position */}
          <div className="mb-3">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Position
            </label>
            <select
              value={selectedOverlay.position}
              onChange={(e) =>
                handleUpdateOverlay(selectedOverlay.id, {
                  position: e.target.value as OverlayPosition,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="top">Top</option>
              <option value="center">Center</option>
              <option value="bottom">Bottom</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          {/* Custom Position */}
          {selectedOverlay.position === 'custom' && (
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  X Position (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={selectedOverlay.customPosition?.x || 50}
                  onChange={(e) =>
                    handleUpdateOverlay(selectedOverlay.id, {
                      customPosition: {
                        x: parseFloat(e.target.value),
                        y: selectedOverlay.customPosition?.y || 50,
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Y Position (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={selectedOverlay.customPosition?.y || 50}
                  onChange={(e) =>
                    handleUpdateOverlay(selectedOverlay.id, {
                      customPosition: {
                        x: selectedOverlay.customPosition?.x || 50,
                        y: parseFloat(e.target.value),
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {/* Style */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Font
              </label>
              <select
                value={selectedOverlay.style.fontFamily}
                onChange={(e) =>
                  handleUpdateOverlay(selectedOverlay.id, {
                    style: { ...selectedOverlay.style, fontFamily: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              >
                {WEB_SAFE_FONTS.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Font Size
              </label>
              <input
                type="number"
                min={12}
                max={120}
                value={selectedOverlay.style.fontSize}
                onChange={(e) =>
                  handleUpdateOverlay(selectedOverlay.id, {
                    style: { ...selectedOverlay.style, fontSize: parseInt(e.target.value) },
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Color
              </label>
              <input
                type="color"
                value={selectedOverlay.style.color}
                onChange={(e) =>
                  handleUpdateOverlay(selectedOverlay.id, {
                    style: { ...selectedOverlay.style, color: e.target.value },
                  })
                }
                className="w-full h-10 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Text Align
              </label>
              <select
                value={selectedOverlay.style.textAlign}
                onChange={(e) =>
                  handleUpdateOverlay(selectedOverlay.id, {
                    style: {
                      ...selectedOverlay.style,
                      textAlign: e.target.value as 'left' | 'center' | 'right',
                    },
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
          </div>

          {/* Animation */}
          <div className="mb-3">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Animation
            </label>
            <select
              value={selectedOverlay.animation}
              onChange={(e) =>
                handleUpdateOverlay(selectedOverlay.id, {
                  animation: e.target.value as OverlayAnimation,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="none">None</option>
              <option value="fade">Fade In/Out</option>
              <option value="slide">Slide Up</option>
              <option value="typewriter">Typewriter</option>
            </select>
          </div>

          {/* Background */}
          <div className="mb-3">
            <label className="flex items-center text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
              <input
                type="checkbox"
                checked={selectedOverlay.background?.enabled || false}
                onChange={(e) =>
                  handleUpdateOverlay(selectedOverlay.id, {
                    background: {
                      ...(selectedOverlay.background || {
                        color: '#000000',
                        opacity: 0.7,
                        padding: 20,
                        borderRadius: 8,
                      }),
                      enabled: e.target.checked,
                    },
                  })
                }
                className="mr-2"
              />
              Background Box
            </label>
            {selectedOverlay.background?.enabled && (
              <div className="grid grid-cols-2 gap-3 ml-6">
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                    Color
                  </label>
                  <input
                    type="color"
                    value={selectedOverlay.background.color}
                    onChange={(e) =>
                      handleUpdateOverlay(selectedOverlay.id, {
                        background: {
                          ...selectedOverlay.background!,
                          color: e.target.value,
                        },
                      })
                    }
                    className="w-full h-10 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                    Opacity
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={selectedOverlay.background.opacity}
                    onChange={(e) =>
                      handleUpdateOverlay(selectedOverlay.id, {
                        background: {
                          ...selectedOverlay.background!,
                          opacity: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full"
                  />
                  <div className="text-xs text-gray-500 dark:text-gray-400 text-center mt-1">
                    {Math.round(selectedOverlay.background.opacity * 100)}%
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
