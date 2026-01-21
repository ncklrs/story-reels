import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TEMPLATES = [
  {
    name: 'Product Showcase - Classic',
    description: 'Classic 3-scene product showcase with hero shot, features, and call-to-action',
    category: 'productShowcase',
    defaultStyle: 'clean and modern',
    defaultDuration: 8,
    sceneTemplates: [
      {
        id: 'hero-shot',
        name: 'Hero Shot',
        action: 'Dramatic reveal of {product.title} rotating slowly on a clean white background with professional lighting',
        duration: 8,
        cameraHint: 'Slow dolly zoom, 50mm lens, studio lighting',
      },
      {
        id: 'features-detail',
        name: 'Features Close-up',
        action: 'Close-up shots highlighting the unique features and craftsmanship of {product.title}',
        duration: 8,
        cameraHint: 'Macro lens, shallow depth of field, smooth pan',
      },
      {
        id: 'lifestyle-cta',
        name: 'Lifestyle Call-to-Action',
        action: '{product.title} being used in a lifestyle setting, showing real-world application',
        duration: 8,
        cameraHint: 'Wide angle, natural lighting, dynamic movement',
      },
    ],
  },
  {
    name: 'Unboxing Experience',
    description: 'Authentic unboxing experience that builds anticipation',
    category: 'unboxing',
    defaultStyle: 'authentic and engaging',
    defaultDuration: 8,
    sceneTemplates: [
      {
        id: 'package-arrival',
        name: 'Package Arrival',
        action: 'Package containing {product.title} being delivered and placed on a surface',
        duration: 6,
        cameraHint: 'Overhead shot, natural lighting',
      },
      {
        id: 'opening-reveal',
        name: 'Opening & Reveal',
        action: 'Hands opening the package and revealing {product.title} for the first time',
        duration: 8,
        cameraHint: 'Close-up, over-shoulder angle, good lighting',
      },
      {
        id: 'first-impression',
        name: 'First Impression',
        action: 'Examining {product.title} closely, showing packaging details and first impressions',
        duration: 8,
        cameraHint: 'Multiple angles, detail shots',
      },
      {
        id: 'in-use',
        name: 'First Use',
        action: 'Using {product.title} for the first time, demonstrating key features',
        duration: 8,
        cameraHint: 'Medium shot, clear demonstration',
      },
    ],
  },
  {
    name: 'Before & After Comparison',
    description: 'Show transformation or improvement with your product',
    category: 'comparison',
    defaultStyle: 'clear and convincing',
    defaultDuration: 8,
    sceneTemplates: [
      {
        id: 'before-state',
        name: 'Before State',
        action: 'Showing the problem or situation before using {product.title}',
        duration: 6,
        cameraHint: 'Clear documentation, neutral lighting',
      },
      {
        id: 'product-intro',
        name: 'Product Introduction',
        action: 'Introducing {product.title} as the solution',
        duration: 6,
        cameraHint: 'Hero shot, professional presentation',
      },
      {
        id: 'application',
        name: 'Application Process',
        action: 'Demonstrating how to use {product.title} to solve the problem',
        duration: 8,
        cameraHint: 'Clear instructional angle',
      },
      {
        id: 'after-results',
        name: 'After Results',
        action: 'Revealing the transformation and results after using {product.title}',
        duration: 8,
        cameraHint: 'Same angle as before shot for clear comparison',
      },
    ],
  },
  {
    name: 'Customer Testimonial Style',
    description: 'Authentic user experience and recommendation format',
    category: 'testimonial',
    defaultStyle: 'authentic and relatable',
    defaultDuration: 8,
    sceneTemplates: [
      {
        id: 'daily-routine',
        name: 'Daily Routine',
        action: 'Person in their daily routine where {product.title} is used',
        duration: 8,
        cameraHint: 'Natural setting, documentary style',
      },
      {
        id: 'product-in-action',
        name: 'Product in Action',
        action: 'Close-up of person using {product.title} with visible satisfaction',
        duration: 8,
        cameraHint: 'Medium close-up, good lighting',
      },
      {
        id: 'recommendation',
        name: 'Personal Recommendation',
        action: 'Person showing {product.title} to camera and giving thumbs up or recommendation gesture',
        duration: 6,
        cameraHint: 'Direct to camera, friendly angle',
      },
    ],
  },
  {
    name: 'Quick Product Demo',
    description: 'Fast-paced demonstration of key features',
    category: 'productShowcase',
    defaultStyle: 'energetic and informative',
    defaultDuration: 6,
    sceneTemplates: [
      {
        id: 'fast-intro',
        name: 'Fast Introduction',
        action: 'Quick reveal of {product.title} with dynamic movement',
        duration: 4,
        cameraHint: 'Fast cuts, dynamic angles',
      },
      {
        id: 'feature-montage',
        name: 'Feature Montage',
        action: 'Rapid showcase of multiple features of {product.title}',
        duration: 6,
        cameraHint: 'Quick cuts between features',
      },
      {
        id: 'final-shot',
        name: 'Final Impact Shot',
        action: '{product.title} in its best presentation with all features visible',
        duration: 4,
        cameraHint: 'Hero angle, dramatic lighting',
      },
    ],
  },
];

export async function seedTemplates() {
  console.log('Seeding UGC templates...');

  // Check if templates already exist
  const existingCount = await prisma.uGCTemplate.count();

  if (existingCount > 0) {
    console.log(`Found ${existingCount} existing templates. Skipping seed.`);
    return;
  }

  // Create all templates
  await prisma.uGCTemplate.createMany({
    data: TEMPLATES,
    skipDuplicates: true,
  });

  console.log(`✓ Created ${TEMPLATES.length} templates`);
  console.log('Template seeding complete!');
}

// Run if called directly
if (require.main === module) {
  seedTemplates()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
