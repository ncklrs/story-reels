/**
 * UGC Scene Templates
 * Pre-defined templates for common product video styles (US-008)
 */

export interface UGCSceneTemplate {
  id: string;
  name: string;
  category: 'productShowcase' | 'unboxing' | 'comparison' | 'testimonial';
  action: string; // Template string with {product.field} placeholders
  duration: 4 | 8 | 12;
  cameraHint: string;
  description?: string;
}

export const UGC_SCENE_TEMPLATES: Record<string, UGCSceneTemplate[]> = {
  productShowcase: [
    {
      id: 'showcase-hero',
      name: 'Hero Shot',
      category: 'productShowcase',
      action: 'Cinematic 360-degree rotation of {product.title}, showcasing every angle with dramatic lighting. Product appears on a premium pedestal against a clean gradient background.',
      duration: 8,
      cameraHint: 'Orbiting camera movement, medium to close-up, cinema camera with 50mm lens',
      description: 'Classic product showcase with rotating display',
    },
    {
      id: 'showcase-lifestyle',
      name: 'Lifestyle Context',
      category: 'productShowcase',
      action: '{product.title} displayed in a beautiful, aspirational lifestyle setting. Natural lighting, minimalist aesthetic, showing the product in everyday use.',
      duration: 8,
      cameraHint: 'Slow push-in, medium shot, natural lighting',
      description: 'Product shown in real-life context',
    },
    {
      id: 'showcase-details',
      name: 'Feature Details',
      category: 'productShowcase',
      action: 'Close-up shots highlighting the premium details of {product.title}. Focus on texture, materials, and craftsmanship. Smooth camera movements reveal quality.',
      duration: 8,
      cameraHint: 'Macro lens, shallow depth of field, tracking shots',
      description: 'Emphasizes product quality and details',
    },
    {
      id: 'showcase-dynamic',
      name: 'Dynamic Action',
      category: 'productShowcase',
      action: '{product.title} in motion, demonstrating key features through dynamic movement. Energy and excitement, modern urban setting.',
      duration: 8,
      cameraHint: 'Fast-paced cuts, dutch angles, wide to medium shots',
      description: 'High-energy product demonstration',
    },
  ],
  unboxing: [
    {
      id: 'unboxing-classic',
      name: 'Classic Unbox',
      category: 'unboxing',
      action: 'First-person view unboxing {product.title}. Hands carefully opening premium packaging, revealing the product layer by layer. Clean overhead shot with soft lighting.',
      duration: 8,
      cameraHint: 'Top-down overhead camera, static or slow zoom',
      description: 'Traditional unboxing experience',
    },
    {
      id: 'unboxing-asmr',
      name: 'ASMR Unboxing',
      category: 'unboxing',
      action: 'Slow, satisfying unboxing of {product.title}. Focus on tactile details - packaging textures, protective materials being removed, product being lifted. ASMR-style presentation.',
      duration: 12,
      cameraHint: 'Close-up, slow movements, macro details',
      description: 'Sensory-focused unboxing',
    },
    {
      id: 'unboxing-reveal',
      name: 'Dramatic Reveal',
      category: 'unboxing',
      action: 'Build anticipation as {product.title} is revealed from its packaging. Dramatic lighting change as box opens, product gleams. Epic music-video style.',
      duration: 8,
      cameraHint: 'Cinematic angles, lighting effects, slow motion',
      description: 'Theatrical product reveal',
    },
  ],
  comparison: [
    {
      id: 'comparison-sidebyside',
      name: 'Side-by-Side',
      category: 'comparison',
      action: '{product.title} compared side-by-side with alternatives. Clear visual demonstration of superior features, quality, and value. Split-screen or alternating shots.',
      duration: 8,
      cameraHint: 'Symmetrical framing, consistent lighting',
      description: 'Direct product comparison',
    },
    {
      id: 'comparison-beforeafter',
      name: 'Before & After',
      category: 'comparison',
      action: 'Transformation using {product.title}. Show the "before" state, then the impressive "after" result. Clear demonstration of product impact.',
      duration: 8,
      cameraHint: 'Matched framing, transition effects',
      description: 'Shows product transformation effect',
    },
    {
      id: 'comparison-upgrade',
      name: 'The Upgrade',
      category: 'comparison',
      action: 'Show why {product.title} is the superior choice. Old, outdated alternatives versus the sleek, modern solution. Progress and innovation narrative.',
      duration: 8,
      cameraHint: 'Contrast in styling and lighting',
      description: 'Positions product as premium upgrade',
    },
  ],
  testimonial: [
    {
      id: 'testimonial-review',
      name: 'User Review',
      category: 'testimonial',
      action: 'Person holding and demonstrating {product.title} while giving an enthusiastic review. Natural, authentic setting. Shows genuine excitement about the product.',
      duration: 8,
      cameraHint: 'Medium shot, natural lighting, handheld feel',
      description: 'Authentic user testimonial',
    },
    {
      id: 'testimonial-story',
      name: 'Customer Story',
      category: 'testimonial',
      action: 'Real customer using {product.title} in their daily life. Documentary-style footage showing how the product solves their problem.',
      duration: 12,
      cameraHint: 'Observational documentary style, natural environment',
      description: 'Narrative customer story',
    },
    {
      id: 'testimonial-expert',
      name: 'Expert Endorsement',
      category: 'testimonial',
      action: 'Industry expert or influencer showcasing {product.title}. Professional setting, authoritative presentation of product benefits and features.',
      duration: 8,
      cameraHint: 'Professional lighting, controlled environment',
      description: 'Authority figure endorsement',
    },
  ],
};

/**
 * Get all templates
 */
export function getAllTemplates(): UGCSceneTemplate[] {
  return Object.values(UGC_SCENE_TEMPLATES).flat();
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: string): UGCSceneTemplate[] {
  return UGC_SCENE_TEMPLATES[category] || [];
}

/**
 * Get template by ID
 */
export function getTemplateById(id: string): UGCSceneTemplate | undefined {
  return getAllTemplates().find(t => t.id === id);
}

/**
 * Get template categories
 */
export function getTemplateCategories(): Array<{ key: string; label: string; count: number }> {
  return [
    {
      key: 'productShowcase',
      label: 'Product Showcase',
      count: UGC_SCENE_TEMPLATES.productShowcase.length,
    },
    {
      key: 'unboxing',
      label: 'Unboxing',
      count: UGC_SCENE_TEMPLATES.unboxing.length,
    },
    {
      key: 'comparison',
      label: 'Comparison',
      count: UGC_SCENE_TEMPLATES.comparison.length,
    },
    {
      key: 'testimonial',
      label: 'Testimonial',
      count: UGC_SCENE_TEMPLATES.testimonial.length,
    },
  ];
}
