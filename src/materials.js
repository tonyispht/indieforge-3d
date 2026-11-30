// Self-contained stylised materials: no textures, so every .GLB stays tiny.
import * as THREE from 'three';
import { clamp } from './utils.js';

// Each preset has 4 slots: [hex, roughness, metalness, emissive]
const ALL = ['weapons', 'armor', 'clothing', 'buildings', 'terrain', 'characters', 'scene'];
export const PALETTES = [
  { id: 'steel-leather', name: 'Forged Steel & Leather', cats: ['weapons', 'armor', 'clothing'],
    slots: [['#aeb7c2', 0.38, 0.9], ['#5b3d28', 0.85, 0], ['#b08d4a', 0.4, 0.85], ['#c43a3a', 0.25, 0.1, 0.15]] },
  { id: 'royal-gold', name: 'Royal Gold & Velvet', cats: ['weapons', 'armor', 'clothing', 'buildings'],
    slots: [['#e0b84a', 0.3, 1], ['#7a1630', 0.95, 0], ['#f3dd8e', 0.28, 0.9], ['#2d7fe0', 0.2, 0.1, 0.2]] },
  { id: 'dark-iron', name: 'Dark Iron & Ember', cats: ['weapons', 'armor'],
    slots: [['#3a3d44', 0.5, 0.85], ['#2a2220', 0.9, 0], ['#7a4a2a', 0.45, 0.7], ['#ff6a1a', 0.3, 0, 0.9]] },
  { id: 'frost-silver', name: 'Frost Silver & Azure', cats: ['weapons', 'armor', 'clothing'],
    slots: [['#d9e6f2', 0.28, 0.95], ['#2a4a7a', 0.8, 0], ['#8fc4e8', 0.3, 0.8], ['#58e0ff', 0.2, 0, 0.7]] },
  { id: 'bone-rust', name: 'Bone & Rusted Bronze', cats: ['weapons', 'armor'],
    slots: [['#9a6a3c', 0.6, 0.7], ['#d8cdb4', 0.85, 0], ['#6a4a2a', 0.6, 0.6], ['#6adf8a', 0.3, 0, 0.35]] },
  { id: 'adventurer', name: 'Adventurer Canvas', cats: ['clothing', 'armor'],
    slots: [['#7b8a5a', 0.95, 0], ['#6a4a30', 0.8, 0], ['#c9a45a', 0.45, 0.7], ['#d9503a', 0.5, 0]] },
  { id: 'wizard-violet', name: 'Wizard Violet & Stars', cats: ['clothing'],
    slots: [['#4a3a9a', 0.9, 0], ['#2a1f5a', 0.9, 0], ['#e8c85a', 0.35, 0.85], ['#ffe27a', 0.3, 0, 0.5]] },
  { id: 'timber-terracotta', name: 'Timber & Terracotta', cats: ['buildings'],
    slots: [['#e8dcc0', 0.95, 0], ['#b5532f', 0.85, 0], ['#5a3a22', 0.9, 0], ['#8d8a82', 0.95, 0]] },
  { id: 'whitewash-thatch', name: 'Whitewash & Thatch', cats: ['buildings'],
    slots: [['#f1ece0', 0.95, 0], ['#b99a4a', 1, 0], ['#4a3424', 0.9, 0], ['#7c7870', 0.95, 0]] },
  { id: 'stone-slate', name: 'Stone & Slate', cats: ['buildings', 'terrain'],
    slots: [['#9a978f', 0.95, 0], ['#3c4654', 0.8, 0.05], ['#6a4a2e', 0.9, 0], ['#6e6c66', 0.95, 0]] },
  { id: 'mossy-forest', name: 'Mossy Forest', cats: ['terrain', 'buildings'],
    slots: [['#5b4332', 0.95, 0], ['#4d8a3a', 0.9, 0], ['#8fbf55', 0.9, 0], ['#e8d86a', 0.5, 0, 0.1]] },
  { id: 'autumn-grove', name: 'Autumn Grove', cats: ['terrain'],
    slots: [['#6a4a34', 0.95, 0], ['#d9822a', 0.9, 0], ['#b8402a', 0.9, 0], ['#f4d35a', 0.5, 0, 0.1]] },
  { id: 'crystal-cavern', name: 'Crystal Cavern', cats: ['terrain'],
    slots: [['#5a5870', 0.9, 0.05], ['#3f7a6a', 0.9, 0], ['#7a5aa8', 0.8, 0], ['#7af0ff', 0.12, 0.1, 0.8]] },
  { id: 'desert-sandstone', name: 'Desert Sandstone', cats: ['terrain', 'buildings'],
    slots: [['#c9a272', 0.95, 0], ['#6f8a4a', 0.9, 0], ['#a8552e', 0.9, 0], ['#e5c86a', 0.6, 0]] },
  { id: 'fairy-grove', name: 'Fairy Mushroom Grove', cats: ['terrain'],
    slots: [['#6a4a3a', 0.95, 0], ['#d93a3a', 0.7, 0], ['#efe6cf', 0.85, 0], ['#fff7e0', 0.6, 0, 0.15]] },
  { id: 'char-fair', name: 'Fair Skin / Chestnut Hair', cats: ['characters'],
    slots: [['#f0c8a4', 0.8, 0], ['#5a3a22', 0.7, 0], ['#6b7a4a', 0.9, 0], ['#5a3d28', 0.8, 0]] },
  { id: 'char-tan', name: 'Tan Skin / Black Hair', cats: ['characters'],
    slots: [['#d29a6a', 0.8, 0], ['#1d1a1a', 0.6, 0], ['#a64a3a', 0.9, 0], ['#3a2a20', 0.8, 0]] },
  { id: 'char-brown', name: 'Deep Brown Skin / Dark Hair', cats: ['characters'],
    slots: [['#8a5a3a', 0.8, 0], ['#15110f', 0.6, 0], ['#d8b24a', 0.9, 0], ['#3a2a20', 0.8, 0]] },
  { id: 'char-dark', name: 'Dark Skin / Silver Hair', cats: ['characters'],
    slots: [['#5a3a2a', 0.8, 0], ['#c9cdd4', 0.6, 0], ['#3a5a8a', 0.9, 0], ['#2a1f1a', 0.8, 0]] },
  { id: 'char-pale-red', name: 'Pale Skin / Red Hair', cats: ['characters'],
    slots: [['#f7dccb', 0.8, 0], ['#b5441f', 0.65, 0], ['#3f6a4a', 0.9, 0], ['#4a3424', 0.8, 0]] },
  { id: 'char-elf', name: 'Moonlit Elf / Platinum', cats: ['characters'],
    slots: [['#ecd9c8', 0.75, 0], ['#e8e4d0', 0.55, 0], ['#3a6a5a', 0.85, 0], ['#8a6a3a', 0.6, 0.4]] },
  { id: 'char-orc', name: 'Green Skin / Black Hair', cats: ['characters'],
    slots: [['#6d9a52', 0.85, 0], ['#1d1a14', 0.7, 0], ['#7a3a22', 0.95, 0], ['#3a2a20', 0.8, 0]] },
  { id: 'scene-meadow', name: 'Summer Meadow', cats: ['scene'],
    slots: [['#6fa14a', 0.95, 0], ['#7a5a3a', 0.95, 0], ['#5b4332', 0.9, 0], ['#4d8a3a', 0.9, 0], ['#8d8a82', 0.95, 0], ['#e8dcc0', 0.95, 0], ['#b5532f', 0.85, 0], ['#3a8fc8', 0.15, 0.1]] },
  { id: 'scene-autumn', name: 'Autumn Valley', cats: ['scene'],
    slots: [['#9a9a4a', 0.95, 0], ['#6a4a34', 0.95, 0], ['#5a3d2c', 0.9, 0], ['#d9822a', 0.9, 0], ['#8a857c', 0.95, 0], ['#eadfc4', 0.95, 0], ['#8a3a22', 0.85, 0], ['#4a7fa8', 0.15, 0.1]] },
  { id: 'scene-winter', name: 'Winter Frost', cats: ['scene'],
    slots: [['#eef3f8', 0.9, 0], ['#8a7a6a', 0.95, 0], ['#4a3a30', 0.9, 0], ['#2f5a45', 0.9, 0], ['#9aa4ac', 0.95, 0], ['#d8d4cc', 0.95, 0], ['#5a6a7a', 0.85, 0], ['#9fd0e8', 0.1, 0.1]] },
  { id: 'scene-desert', name: 'Desert Oasis', cats: ['scene'],
    slots: [['#d8b878', 0.95, 0], ['#a8854e', 0.95, 0], ['#6a4a2a', 0.9, 0], ['#7a8a3a', 0.9, 0], ['#c09a6a', 0.95, 0], ['#e8d4a8', 0.95, 0], ['#a8552e', 0.85, 0], ['#4aa8b8', 0.15, 0.1]] },
];

export const presetsFor = (cat) => PALETTES.filter((p) => p.cats.includes(cat));
export const getPreset = (id) => PALETTES.find((p) => p.id === id) || PALETTES[0];

export function makeMaterials(preset, colors, { roughBias = 0, metalBias = 0, glow = 0 } = {}, names = []) {
  const mats = {};
  preset.slots.forEach((s, i) => {
    const color = colors[i] || s[0];
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness: clamp(s[1] + roughBias, 0.05, 1),
      metalness: clamp(s[2] + metalBias, 0, 1),
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const em = (s[3] || 0) + (i === 3 ? glow : 0);
    if (i === 3 && em > 0) {
      m.emissive = new THREE.Color(color);
      m.emissiveIntensity = clamp(em, 0, 2);
    }
    m.name = (names[i] || ['Primary', 'Secondary', 'Accent', 'Detail'][i] || 'Slot' + i).replace(/[^A-Za-z0-9]+/g, '_');
    mats['m' + i] = m;
  });
  return mats;
}

export const disposeMaterials = (mats) => Object.values(mats).forEach((m) => m.dispose());
export { ALL };
