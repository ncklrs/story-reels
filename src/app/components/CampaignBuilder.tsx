'use client';

import { useState, useEffect } from 'react';
import { UGCTemplate, UGCSceneTemplate, CampaignScene, TransitionConfig, CampaignOverlay, ShopifyProduct } from '@/lib/types';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TransitionSelector } from './TransitionSelector';
import { OverlayEditor } from './OverlayEditor';
import { AudioPicker, AudioConfig } from './AudioPicker';

interface SortableSceneItemProps {
  scene: CampaignScene;
  index: number;
  onRemove: () => void;
  onDurationChange: (duration: number) => void;
  onTransitionChange: (transition: TransitionConfig) => void;
  showTransition: boolean;
}

function SortableSceneItem({ scene, index, onRemove, onDurationChange, onTransitionChange, showTransition }: SortableSceneItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: scene.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 mb-3"
    >
      <div className="flex items-start gap-3">
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing mt-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
          </svg>
        </div>

        <div className="flex-1">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Scene {index + 1}
              </span>
              <span className="text-sm font-semibold text-gray-900 dark:text-white">
                {scene.templateName}
              </span>
            </div>
            <button
              onClick={onRemove}
              className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
              title="Remove scene"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{scene.action}</p>

          <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
            <div className="flex items-center gap-2">
              <label htmlFor={`duration-${scene.id}`}>Duration:</label>
              <select
                id={`duration-${scene.id}`}
                value={scene.duration}
                onChange={(e) => onDurationChange(parseInt(e.target.value))}
                className="border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              >
                <option value={4}>4s</option>
                <option value={6}>6s</option>
                <option value={8}>8s</option>
                <option value={12}>12s</option>
              </select>
            </div>
            {scene.cameraHint && (
              <span className="text-gray-400 dark:text-gray-500">
                Camera: {scene.cameraHint}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Transition Selector */}
      {showTransition && (
        <TransitionSelector
          value={scene.transition || { type: 'none', durationSeconds: 0.5 }}
          onChange={onTransitionChange}
          sceneIndex={index}
        />
      )}
    </div>
  );
}

interface CampaignBuilderProps {
  productId: string;
  storeId: string;
  product?: ShopifyProduct;
  onSave: (campaign: { name: string; scenes: CampaignScene[]; overlays?: CampaignOverlay[]; audio?: AudioConfig; templateId?: string }) => Promise<void>;
  initialName?: string;
  initialScenes?: CampaignScene[];
  initialOverlays?: CampaignOverlay[];
  initialAudio?: AudioConfig;
  initialTemplateId?: string;
}

export function CampaignBuilder({
  productId,
  storeId,
  product,
  onSave,
  initialName = '',
  initialScenes = [],
  initialOverlays = [],
  initialAudio,
  initialTemplateId,
}: CampaignBuilderProps) {
  const [campaignName, setCampaignName] = useState(initialName);
  const [templates, setTemplates] = useState<UGCTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(initialTemplateId);
  const [scenes, setScenes] = useState<CampaignScene[]>(initialScenes);
  const [overlays, setOverlays] = useState<CampaignOverlay[]>(initialOverlays);
  const [audio, setAudio] = useState<AudioConfig>(
    initialAudio || { volume: 80, fadeIn: 1, fadeOut: 2, customUpload: false }
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    async function fetchTemplates() {
      try {
        const response = await fetch('/api/templates');
        if (!response.ok) throw new Error('Failed to fetch templates');
        const data = await response.json();
        setTemplates(data.templates);
      } catch (error) {
        console.error('Failed to load templates:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchTemplates();
  }, []);

  const handleTemplateSelect = (template: UGCTemplate) => {
    setSelectedTemplateId(template.id);
    const newScenes: CampaignScene[] = template.sceneTemplates.map((st: UGCSceneTemplate) => ({
      id: `${Date.now()}-${Math.random()}`,
      templateId: st.id,
      templateName: st.name,
      action: st.action,
      duration: st.duration,
      cameraHint: st.cameraHint,
      transition: { type: 'crossfade', durationSeconds: 0.5 },
    }));
    setScenes(newScenes);
  };

  const handleAddScene = (sceneTemplate: UGCSceneTemplate) => {
    const newScene: CampaignScene = {
      id: `${Date.now()}-${Math.random()}`,
      templateId: sceneTemplate.id,
      templateName: sceneTemplate.name,
      action: sceneTemplate.action,
      duration: sceneTemplate.duration,
      cameraHint: sceneTemplate.cameraHint,
      transition: { type: 'crossfade', durationSeconds: 0.5 },
    };
    setScenes([...scenes, newScene]);
  };

  const handleRemoveScene = (index: number) => {
    setScenes(scenes.filter((_, i) => i !== index));
  };

  const handleDurationChange = (index: number, duration: number) => {
    const updatedScenes = [...scenes];
    updatedScenes[index].duration = duration;
    setScenes(updatedScenes);
  };

  const handleTransitionChange = (index: number, transition: TransitionConfig) => {
    const updatedScenes = [...scenes];
    updatedScenes[index].transition = transition;
    setScenes(updatedScenes);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setScenes((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleSave = async () => {
    if (!campaignName.trim()) {
      alert('Please enter a campaign name');
      return;
    }

    if (scenes.length === 0) {
      alert('Please add at least one scene');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: campaignName,
        scenes,
        overlays,
        audio: audio.trackId || audio.url ? audio : undefined,
        templateId: selectedTemplateId,
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredTemplates = categoryFilter
    ? templates.filter((t) => t.category === categoryFilter)
    : templates;

  const categories = [
    { value: '', label: 'All Categories' },
    { value: 'productShowcase', label: 'Product Showcase' },
    { value: 'unboxing', label: 'Unboxing' },
    { value: 'comparison', label: 'Comparison' },
    { value: 'testimonial', label: 'Testimonial' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Template Selector */}
      <div className="lg:col-span-1">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Templates</h3>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg mb-4 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          >
            {categories.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {filteredTemplates.map((template) => (
              <button
                key={template.id}
                onClick={() => handleTemplateSelect(template)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  selectedTemplateId === template.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                <div className="font-medium text-gray-900 dark:text-white mb-1">
                  {template.name}
                </div>
                <div className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                  {template.description}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-500">
                  {template.sceneTemplates.length} scenes • {template.useCount} uses
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Campaign Builder */}
      <div className="lg:col-span-2">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Campaign Name
            </label>
            <input
              type="text"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              placeholder="e.g., Summer Product Launch"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            />
          </div>

          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Scenes ({scenes.length})
            </h3>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Total duration: {scenes.reduce((sum, s) => sum + s.duration, 0)}s
            </div>
          </div>

          {scenes.length === 0 ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              Select a template to get started, or add scenes individually
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={scenes.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                {scenes.map((scene, index) => (
                  <SortableSceneItem
                    key={scene.id}
                    scene={scene}
                    index={index}
                    onRemove={() => handleRemoveScene(index)}
                    onDurationChange={(duration) => handleDurationChange(index, duration)}
                    onTransitionChange={(transition) => handleTransitionChange(index, transition)}
                    showTransition={index < scenes.length - 1}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}

          {/* Overlay Editor */}
          {scenes.length > 0 && (
            <div className="mt-6">
              <OverlayEditor
                scenes={scenes}
                overlays={overlays}
                product={product}
                onChange={setOverlays}
              />
            </div>
          )}

          {/* Audio Picker */}
          {scenes.length > 0 && (
            <div className="mt-6">
              <AudioPicker
                value={audio}
                onChange={setAudio}
                videoDuration={scenes.reduce((sum, s) => sum + s.duration, 0)}
              />
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving || !campaignName.trim() || scenes.length === 0}
              className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              disabled={saving || !campaignName.trim() || scenes.length === 0}
              className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              Save & Generate
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
