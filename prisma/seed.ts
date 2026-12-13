import { PrismaClient, AnimationType, ConfigSection, StoreItemType } from '@prisma/client';

const prisma = new PrismaClient();
const giftCategoryNames = ['Luxury', 'Royal', 'Vehicles', 'Cosmic', 'Floral', 'Hearts', 'Celebration', 'Fantasy', 'Treasures', 'Everyday'];
const storeCategoryNames = ['Entry', 'Frames', 'Name tags', 'VIP', 'SVIP', 'Badges'];
const giftThemes = [
  { name: 'Velvet Rose', category: 'Luxury', icon: '🌹', cost: 199 }, { name: 'Golden Phoenix', category: 'Royal', icon: '🦅', cost: 999 },
  { name: 'Celestial Crown', category: 'Royal', icon: '👑', cost: 2999 }, { name: 'Aurora Supercar', category: 'Vehicles', icon: '🏎️', cost: 4999 },
  { name: 'Moonlight Comet', category: 'Cosmic', icon: '☄️', cost: 1599 }, { name: 'Crystal Peony', category: 'Floral', icon: '💐', cost: 499 },
  { name: 'Infinite Love', category: 'Hearts', icon: '💖', cost: 699 }, { name: 'Starlit Champagne', category: 'Celebration', icon: '🍾', cost: 1299 },
  { name: 'Dragon Blessing', category: 'Fantasy', icon: '🐉', cost: 3999 }, { name: 'Ocean Diamond', category: 'Treasures', icon: '💎', cost: 1899 },
];
const colorways = ['#8d6bdd', '#f1be68', '#6ccbc2', '#f17fa2', '#79a8ff', '#a9825f', '#b78ade', '#72c98c', '#ff8a63', '#4fbbbd', '#db78b1', '#9b9f48'];
const lottieUrls = ['/animations/gift-bloom.json', '/animations/dragon-burst.json'];

async function main() {
  const giftCategories = await Promise.all(giftCategoryNames.map((title, i) => {
    const id = `10000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
    return prisma.dynamicConfig.upsert({ where: { id }, update: { title, isActive: true, sortOrder: i }, create: { id, section: ConfigSection.GIFT_CATEGORY, title, sortOrder: i } });
  }));
  const storeCategories = await Promise.all(storeCategoryNames.map((title, i) => {
    const id = `20000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
    return prisma.dynamicConfig.upsert({ where: { id }, update: { title, isActive: true, sortOrder: i }, create: { id, section: ConfigSection.STORE_CATEGORY, title, sortOrder: i } });
  }));
  const giftCategoryByName = Object.fromEntries(giftCategories.map(row => [row.title, row.id]));
  const storeCategoryByName = Object.fromEntries(storeCategories.map(row => [row.title, row.id]));

  const featuredGifts = [
    { slug: 'rose', name: 'Rose', icon: '🌹', coinCost: 10, diamondValue: 5, categoryId: giftCategoryByName.Floral, animationUrl: '/animations/gift-bloom.json', animationType: AnimationType.LOTTIE },
    { slug: 'sports-car', name: 'Sports Car · SVGA sample placeholder', icon: '🏎️', coinCost: 999, diamondValue: 499, categoryId: giftCategoryByName.Vehicles, animationUrl: '/animations/sports-car-placeholder.svga', animationType: AnimationType.SVGA },
    { slug: 'dragon', name: 'Dragon', icon: '🐉', coinCost: 2999, diamondValue: 1499, categoryId: giftCategoryByName.Fantasy, animationUrl: '/animations/dragon-burst.json', animationType: AnimationType.LOTTIE },
  ];
  for (const gift of featuredGifts) {
    const { slug, ...data } = gift;
    await prisma.gift.upsert({ where: { slug }, update: data, create: { slug, ...data } });
  }

  const extraGifts = Array.from({ length: 1000 }, (_, index) => {
    const theme = giftThemes[index % giftThemes.length];
    const collection = Math.floor(index / giftThemes.length) + 1;
    return {
      slug: `lux-gift-${String(index + 1).padStart(4, '0')}`,
      name: `${theme.name} · Collection ${String(collection).padStart(3, '0')}`,
      icon: theme.icon,
      categoryId: giftCategoryByName[theme.category],
      coinCost: theme.cost + Math.floor(index / 100) * 25,
      diamondValue: Math.floor((theme.cost + Math.floor(index / 100) * 25) * 0.5),
      animationUrl: lottieUrls[index % lottieUrls.length],
      animationType: AnimationType.LOTTIE,
      isActive: true,
      sortOrder: index + 10,
    };
  });
  await prisma.gift.createMany({ data: extraGifts, skipDuplicates: true });

  const featuredItems = [
    { slug: 'golden-entry', name: 'Golden entrance', categoryKey: 'Entry', itemType: StoreItemType.ENTRY_VEHICLE, priceCoins: 1500, animationUrl: '/animations/gift-bloom.json', animationType: AnimationType.LOTTIE },
    { slug: 'starlight-frame', name: 'Starlight frame', categoryKey: 'Frames', itemType: StoreItemType.AVATAR_FRAME, priceCoins: 650, animationUrl: '/animations/frame-loop.json', animationType: AnimationType.LOTTIE },
    { slug: 'starlight-name-tag', name: 'Starlight name tag', categoryKey: 'Name tags', itemType: StoreItemType.NAME_TAG, priceCoins: 480, animationUrl: '/animations/frame-loop.json', animationType: AnimationType.LOTTIE, colorEffect: '#b78ade' },
    { slug: 'moonlight-badge', name: 'Moonlight badge', categoryKey: 'Badges', itemType: StoreItemType.BADGE, priceCoins: 900, animationUrl: '/animations/gift-bloom.json', animationType: AnimationType.LOTTIE },
    { slug: 'vip-2-badge', name: 'VIP 2 · Golden glow', categoryKey: 'VIP', itemType: StoreItemType.VIP, tierLevel: 2, priceCoins: 2800, animationUrl: '/animations/frame-loop.json', animationType: AnimationType.LOTTIE },
    { slug: 'svip-1-badge', name: 'SVIP 1 · Celestial', categoryKey: 'SVIP', itemType: StoreItemType.SVIP, tierLevel: 1, priceCoins: 9999, animationUrl: '/animations/dragon-burst.json', animationType: AnimationType.LOTTIE },
    { slug: 'svga-vehicle-demo', name: 'SVGA vehicle placeholder', categoryKey: 'Entry', itemType: StoreItemType.ENTRY_VEHICLE, priceCoins: 0, animationUrl: '/animations/sports-car-placeholder.svga', animationType: AnimationType.SVGA },
  ];
  for (const item of featuredItems) {
    const { slug, categoryKey, ...data } = item;
    await prisma.storeItem.upsert({ where: { slug }, update: { ...data, categoryId: storeCategoryByName[categoryKey] }, create: { slug, ...data, categoryId: storeCategoryByName[categoryKey] } });
  }

  const extraItems = [
    ...Array.from({ length: 36 }, (_, i) => ({ slug: `frame-drop-${String(i + 1).padStart(2, '0')}`, name: `${['Aurora', 'Velvet', 'Starlight', 'Opal', 'Moonlit', 'Rosegold'][i % 6]} Frame · ${String(i + 1).padStart(2, '0')}`, categoryKey: 'Frames', itemType: StoreItemType.AVATAR_FRAME, priceCoins: 450 + i * 85, colorEffect: colorways[i % colorways.length], animationUrl: '/animations/frame-loop.json' })),
    ...Array.from({ length: 36 }, (_, i) => ({ slug: `entry-drop-${String(i + 1).padStart(2, '0')}`, name: `${['Celestial Ride', 'Golden Arrival', 'Velvet Motor', 'Moonbeam Coupe', 'Royal Drift', 'Aurora Cruiser'][i % 6]} · ${String(i + 1).padStart(2, '0')}`, categoryKey: 'Entry', itemType: StoreItemType.ENTRY_VEHICLE, priceCoins: 1200 + i * 190, colorEffect: colorways[(i + 4) % colorways.length], animationUrl: '/animations/dragon-burst.json' })),
    ...Array.from({ length: 36 }, (_, i) => ({ slug: `name-tag-${String(i + 1).padStart(2, '0')}`, name: `${['Prism', 'Satin', 'Aurora', 'Candy', 'Ocean', 'Sunset'][i % 6]} Name Tag · ${String(i + 1).padStart(2, '0')}`, categoryKey: 'Name tags', itemType: StoreItemType.NAME_TAG, priceCoins: 300 + i * 45, colorEffect: colorways[(i + 7) % colorways.length], animationUrl: '/animations/frame-loop.json' })),
    ...Array.from({ length: 7 }, (_, i) => ({ slug: `vip-tier-${i + 1}`, name: `VIP ${i + 1} · ${['First Light', 'Golden Hour', 'Velvet Night', 'Royal Bloom', 'Sapphire', 'Celestial', 'Eternal'][i]}`, categoryKey: 'VIP', itemType: StoreItemType.VIP, tierLevel: i + 1, priceCoins: 1200 + (i + 1) * 1800, colorEffect: colorways[i % colorways.length], animationUrl: '/animations/frame-loop.json' })),
    ...Array.from({ length: 5 }, (_, i) => ({ slug: `svip-tier-${i + 1}`, name: `SVIP ${i + 1} · ${['Pearl', 'Eclipse', 'Empress', 'Galaxy', 'Eternal'][i]}`, categoryKey: 'SVIP', itemType: StoreItemType.SVIP, tierLevel: i + 1, priceCoins: 9500 + (i + 1) * 8500, colorEffect: colorways[(i + 3) % colorways.length], animationUrl: '/animations/dragon-burst.json' })),
    ...Array.from({ length: 24 }, (_, i) => ({ slug: `badge-drop-${String(i + 1).padStart(2, '0')}`, name: `${['Diamond', 'Comet', 'Orchid', 'Phoenix', 'Pearl', 'Starlight'][i % 6]} Badge · ${String(i + 1).padStart(2, '0')}`, categoryKey: 'Badges', itemType: StoreItemType.BADGE, priceCoins: 550 + i * 130, colorEffect: colorways[(i + 1) % colorways.length], animationUrl: '/animations/frame-loop.json' })),
  ].map(item => ({ ...item, categoryId: storeCategoryByName[item.categoryKey], animationType: AnimationType.LOTTIE, isActive: true, durationDays: 30 }));
  await prisma.storeItem.createMany({ data: extraItems, skipDuplicates: true });

  console.log(`Seeded ${featuredGifts.length + extraGifts.length} gifts, 36+ frames, 36+ entry effects, 36+ color name tags, VIP 1-7, SVIP 1-5 and 24 badges.`);
}

main().finally(async () => prisma.$disconnect());
