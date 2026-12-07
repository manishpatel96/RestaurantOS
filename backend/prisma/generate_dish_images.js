import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../src/config/prisma.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DISHES_DIR = path.resolve(__dirname, '../../frontend/public/dishes');

function getFlavorTheme(name) {
  const n = name.toLowerCase();
  if (n.includes('mint') || n.includes('hara') || n.includes('herb') || n.includes('pista') || n.includes('lime')) {
    return { primary: '#16a34a', secondary: '#86efac', accent: '#15803d', bg1: '#064e3b', bg2: '#022c22' };
  }
  if (n.includes('strawberry') || n.includes('rose') || n.includes('pomegranate') || n.includes('watermelon') || n.includes('gulkand')) {
    return { primary: '#e11d48', secondary: '#fda4af', accent: '#9f1239', bg1: '#4c0519', bg2: '#1f040b' };
  }
  if (n.includes('mango') || n.includes('saffron') || n.includes('alphonso') || n.includes('zafrani') || n.includes('kesar') || n.includes('peach')) {
    return { primary: '#f59e0b', secondary: '#fde047', accent: '#d97706', bg1: '#451a03', bg2: '#1c0a01' };
  }
  if (n.includes('blueberry') || n.includes('kokum')) {
    return { primary: '#7c3aed', secondary: '#c4b5fd', accent: '#4c1d95', bg1: '#2e1065', bg2: '#13052b' };
  }
  if (n.includes('chocolate') || n.includes('belgian') || n.includes('hazelnut') || n.includes('coffee') || n.includes('molten')) {
    return { primary: '#5c2d16', secondary: '#d6a985', accent: '#3b180a', bg1: '#271209', bg2: '#110703' };
  }
  if (n.includes('malai') || n.includes('cream') || n.includes('vanilla') || n.includes('rabri') || n.includes('afghani')) {
    return { primary: '#fde68a', secondary: '#fffbeb', accent: '#d97706', bg1: '#292524', bg2: '#0c0a09' };
  }
  if (n.includes('chilli') || n.includes('spicy') || n.includes('kolhapuri') || n.includes('vindaloo') || n.includes('peri') || n.includes('rogan')) {
    return { primary: '#dc2626', secondary: '#fb923c', accent: '#7f1d1d', bg1: '#450a0a', bg2: '#1a0303' };
  }
  return { primary: '#ea580c', secondary: '#fdba74', accent: '#9a3412', bg1: '#3a1c0e', bg2: '#170b06' };
}

function renderSvgForDish(name, theme) {
  const n = name.toLowerCase();
  const { primary, secondary, accent, bg1, bg2 } = theme;

  const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="68%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </radialGradient>
    <radialGradient id="sauce" cx="45%" cy="40%" r="58%">
      <stop offset="0%" stop-color="${secondary}"/>
      <stop offset="55%" stop-color="${primary}"/>
      <stop offset="100%" stop-color="${accent}"/>
    </radialGradient>
  </defs>
  <rect width="400" height="300" fill="url(#bg)"/>
  ${inner}
</svg>`;

  // 1. Seekh Kebab
  if (n.includes('seekh')) {
    return wrap(`
      <ellipse cx="200" cy="168" rx="145" ry="74" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="160" rx="140" ry="70" fill="#292524" stroke="#57534e" stroke-width="3"/>
      <line x1="90" y1="138" x2="310" y2="122" stroke="#d4d4d8" stroke-width="4"/>
      <rect x="115" y="118" width="160" height="22" rx="11" transform="rotate(-4 195 129)" fill="${primary}" stroke="${accent}" stroke-width="2"/>
      <line x1="90" y1="172" x2="310" y2="156" stroke="#d4d4d8" stroke-width="4"/>
      <rect x="120" y="152" width="160" height="22" rx="11" transform="rotate(-4 200 163)" fill="${accent}" stroke="${primary}" stroke-width="2"/>
      <circle cx="290" cy="192" r="24" fill="#16a34a" stroke="#bbf7d0" stroke-width="2"/>
      <circle cx="115" cy="190" r="14" fill="#a3e635"/>
      <circle cx="150" cy="130" r="3" fill="#fef08a"/><circle cx="210" cy="162" r="3" fill="#fef08a"/>
    `);
  }

  // 2. Hara Bhara Kebab
  if (n.includes('hara bhara')) {
    return wrap(`
      <ellipse cx="200" cy="168" rx="138" ry="72" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="160" rx="134" ry="68" fill="#1c1917" stroke="#78716c" stroke-width="3"/>
      <g fill="#15803d" stroke="#22c55e" stroke-width="2">
        <ellipse cx="150" cy="146" rx="34" ry="22"/><ellipse cx="220" cy="136" rx="34" ry="22"/>
        <ellipse cx="182" cy="180" rx="34" ry="22"/><ellipse cx="250" cy="172" rx="32" ry="20"/>
      </g>
      <g fill="#fef3c7">
        <ellipse cx="150" cy="144" rx="8" ry="4"/><ellipse cx="220" cy="134" rx="8" ry="4"/>
        <ellipse cx="182" cy="178" rx="8" ry="4"/><ellipse cx="250" cy="170" rx="8" ry="4"/>
      </g>
      <circle cx="105" cy="178" r="18" fill="${primary}"/>
    `);
  }

  // 2b. Burger (must precede mushroom check so Truffle Mushroom Burger renders as a burger)
  if (n.includes('burger')) {
    return wrap(`
      <ellipse cx="200" cy="232" rx="115" ry="24" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="220" rx="110" ry="22" fill="#e7e5e4"/>
      <rect x="130" y="182" width="140" height="28" rx="12" fill="#d97706"/>
      <rect x="122" y="160" width="156" height="26" rx="10" fill="#451a03" stroke="#78350f" stroke-width="2"/>
      <polygon points="126,160 274,160 264,174 220,166 175,176 136,164" fill="#fbbf24"/>
      <path d="M124 156 Q160 144 200 156 Q240 144 276 156" fill="none" stroke="#22c55e" stroke-width="7" stroke-linecap="round"/>
      <path d="M128 148 Q128 90 200 90 Q272 90 272 148 Z" fill="#f59e0b" stroke="#b45309" stroke-width="2"/>
      <g fill="#fef3c7">
        <ellipse cx="170" cy="112" rx="4" ry="2"/><ellipse cx="202" cy="105" rx="4" ry="2"/><ellipse cx="230" cy="116" rx="4" ry="2"/>
      </g>
    `);
  }

  // 3. Mushroom Skewers
  if (n.includes('mushroom')) {
    return wrap(`
      <ellipse cx="200" cy="168" rx="140" ry="72" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="160" rx="134" ry="66" fill="#292524" stroke="#78716c" stroke-width="2.5"/>
      <line x1="95" y1="130" x2="305" y2="185" stroke="#d97706" stroke-width="4" stroke-linecap="round"/>
      <g fill="#78350f" stroke="${secondary}" stroke-width="2">
        <circle cx="145" cy="143" r="18"/><circle cx="188" cy="154" r="19"/><circle cx="232" cy="166" r="18"/><circle cx="272" cy="176" r="16"/>
      </g>
      <rect x="162" y="138" width="14" height="14" rx="2" fill="#22c55e"/>
      <rect x="208" y="150" width="14" height="14" rx="2" fill="#ef4444"/>
      <circle cx="122" cy="188" r="18" fill="#4ade80" opacity="0.85"/>
    `);
  }

  // 4. Crispy Corn
  if (n.includes('corn')) {
    return wrap(`
      <ellipse cx="200" cy="168" rx="134" ry="72" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="160" rx="130" ry="68" fill="#1c1917" stroke="#78716c" stroke-width="3"/>
      <g fill="#fbbf24" stroke="${primary}" stroke-width="1.5">
        <circle cx="160" cy="150" r="12"/><circle cx="186" cy="140" r="13"/><circle cx="212" cy="144" r="12"/>
        <circle cx="238" cy="154" r="11"/><circle cx="146" cy="168" r="12"/><circle cx="174" cy="165" r="14"/>
        <circle cx="202" cy="162" r="14"/><circle cx="228" cy="170" r="13"/><circle cx="188" cy="182" r="12"/>
      </g>
      <circle cx="215" cy="156" r="5" fill="#22c55e"/><circle cx="175" cy="152" r="4" fill="#ef4444"/>
    `);
  }

  // 5. Paneer Tikka / Chicken Tikka
  if (n.includes('tikka')) {
    const isChicken = n.includes('chicken');
    return wrap(`
      <ellipse cx="200" cy="168" rx="140" ry="74" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="160" rx="135" ry="68" fill="#1c1917" stroke="#78716c" stroke-width="3"/>
      <line x1="95" y1="145" x2="305" y2="145" stroke="#a8a29e" stroke-width="4"/>
      <g fill="${isChicken ? primary : secondary}" stroke="${accent}" stroke-width="2">
        <rect x="125" y="126" width="32" height="32" rx="8"/>
        <rect x="172" y="124" width="34" height="34" rx="8"/>
        <rect x="222" y="126" width="32" height="32" rx="8"/>
      </g>
      <rect x="158" y="132" width="12" height="20" rx="3" fill="#22c55e"/>
      <rect x="208" y="132" width="12" height="20" rx="3" fill="#ef4444"/>
      <circle cx="135" cy="188" r="18" fill="#16a34a"/><circle cx="268" cy="185" r="14" fill="#fde047"/>
    `);
  }

  // 6. Egg Curry
  if (n.includes('egg curry')) {
    return wrap(`
      <ellipse cx="200" cy="230" rx="130" ry="26" fill="#000" opacity="0.45"/>
      <path d="M90 140 Q90 225 200 225 Q310 225 310 140 Z" fill="#b45309"/>
      <ellipse cx="200" cy="140" rx="110" ry="38" fill="#d97706"/>
      <ellipse cx="200" cy="142" rx="98" ry="31" fill="url(#sauce)"/>
      <g transform="rotate(-12 168 144)">
        <ellipse cx="168" cy="144" rx="22" ry="15" fill="#fffbeb"/>
        <circle cx="168" cy="144" r="9" fill="#f59e0b"/>
      </g>
      <g transform="rotate(14 228 142)">
        <ellipse cx="228" cy="142" rx="22" ry="15" fill="#fffbeb"/>
        <circle cx="228" cy="142" r="9" fill="#f59e0b"/>
      </g>
      <circle cx="198" cy="134" r="5" fill="#16a34a"/>
    `);
  }

  // 7. Curries (Paneer Masala, Dal Tadka, Chicken Curry, Mutton Masala, Chana Masala)
  if (n.includes('curry') || n.includes('masala') || n.includes('dal')) {
    const isDal = n.includes('dal');
    const isChana = n.includes('chana');
    return wrap(`
      <ellipse cx="200" cy="232" rx="135" ry="26" fill="#000" opacity="0.45"/>
      <path d="M88 138 Q88 228 200 228 Q312 228 312 138 Z" fill="#b45309"/>
      <ellipse cx="200" cy="138" rx="112" ry="38" fill="#f59e0b"/>
      <ellipse cx="200" cy="140" rx="100" ry="32" fill="${isDal ? '#eab308' : 'url(#sauce)'}"/>
      ${
        isChana
          ? `<g fill="#d97706" stroke="#78350f" stroke-width="1"><circle cx="165" cy="142" r="7"/><circle cx="185" cy="135" r="7"/><circle cx="205" cy="144" r="7"/><circle cx="225" cy="138" r="7"/><circle cx="195" cy="150" r="7"/></g>`
          : isDal
          ? `<path d="M165 138 Q195 128 225 142" fill="none" stroke="#dc2626" stroke-width="4" stroke-linecap="round"/><circle cx="210" cy="146" r="4" fill="#15803d"/>`
          : `<rect x="158" y="132" width="18" height="14" rx="4" fill="${secondary}"/><rect x="215" y="134" width="20" height="14" rx="4" fill="${secondary}"/><path d="M145 144 Q180 126 215 144 T260 138" fill="none" stroke="#fef3c7" stroke-width="4" stroke-linecap="round" opacity="0.85"/>`
      }
      <circle cx="195" cy="142" r="6" fill="#16a34a"/>
    `);
  }

  // 8. Biryani / Pulao
  if (n.includes('biryani') || n.includes('pulao')) {
    const hasEgg = n.includes('egg');
    return wrap(`
      <ellipse cx="200" cy="232" rx="125" ry="26" fill="#000" opacity="0.45"/>
      <path d="M95 142 Q95 228 200 228 Q305 228 305 142 Z" fill="#9a3412"/>
      <ellipse cx="200" cy="142" rx="105" ry="35" fill="#c2410c"/>
      <ellipse cx="200" cy="140" rx="94" ry="29" fill="#fef3c7"/>
      <ellipse cx="180" cy="136" rx="45" ry="15" fill="${secondary}" opacity="0.7"/>
      <g fill="${primary}">
        <rect x="160" y="132" width="16" height="10" rx="4"/><rect x="215" y="136" width="18" height="10" rx="4"/>
      </g>
      ${hasEgg ? `<ellipse cx="202" cy="134" rx="18" ry="12" fill="#fff"/><circle cx="202" cy="134" r="7" fill="#f59e0b"/>` : ''}
      <circle cx="178" cy="146" r="5" fill="#16a34a"/><circle cx="235" cy="130" r="4" fill="#16a34a"/>
    `);
  }

  // 9. Naan / Kulcha
  if (n.includes('naan') || n.includes('kulcha')) {
    const isKulcha = n.includes('kulcha');
    return wrap(`
      <ellipse cx="200" cy="175" rx="140" ry="70" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="165" rx="135" ry="66" fill="#292524" stroke="#78716c" stroke-width="2.5"/>
      ${
        isKulcha
          ? `<circle cx="175" cy="158" r="52" fill="#fde68a" stroke="#d97706" stroke-width="3"/><circle cx="228" cy="166" r="48" fill="#fef08a" stroke="#b45309" stroke-width="3"/>`
          : `<path d="M110 175 Q140 105 255 125 Q300 155 245 198 Q155 210 110 175 Z" fill="#fde68a" stroke="#b45309" stroke-width="3"/>`
      }
      <circle cx="175" cy="150" r="7" fill="#78350f" opacity="0.65"/><circle cx="215" cy="162" r="9" fill="#78350f" opacity="0.55"/>
      <circle cx="195" cy="170" r="5" fill="#16a34a"/><circle cx="230" cy="148" r="4" fill="#16a34a"/>
    `);
  }

  // 10. Cold Beverages (Lassi, Mojito, Iced Tea, Cold Coffee, Milkshake, Nimbu Pani)
  if (
    n.includes('lassi') ||
    n.includes('mojito') ||
    n.includes('iced tea') ||
    n.includes('coffee') ||
    n.includes('milkshake') ||
    n.includes('nimbu')
  ) {
    const isShakeOrCoffee = n.includes('coffee') || n.includes('milkshake');
    return wrap(`
      <ellipse cx="200" cy="248" rx="68" ry="14" fill="#000" opacity="0.45"/>
      <path d="M148 78 L252 78 L232 242 L168 242 Z" fill="#ffffff18" stroke="#ffffff66" stroke-width="3"/>
      <path d="M153 102 L247 102 L228 238 L172 238 Z" fill="url(#sauce)"/>
      ${
        isShakeOrCoffee
          ? `<path d="M155 102 Q200 68 245 102 Z" fill="#fffbeb"/><circle cx="200" cy="76" r="9" fill="#e11d48"/>`
          : `<ellipse cx="200" cy="102" rx="47" ry="10" fill="${secondary}"/><circle cx="185" cy="150" r="11" fill="#ffffff44"/><circle cx="215" cy="185" r="10" fill="#ffffff44"/>`
      }
      <line x1="226" y1="45" x2="202" y2="145" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
      <circle cx="250" cy="84" r="16" fill="#84cc16" stroke="#ecfccb" stroke-width="2"/>
    `);
  }

  // 11. Desserts (Rasmalai, Kulfi, Halwa, Brownie, Sorbet, Gulab Jamun)
  if (n.includes('kulfi')) {
    return wrap(`
      <ellipse cx="200" cy="242" rx="85" ry="18" fill="#000" opacity="0.45"/>
      <polygon points="165,195 235,195 215,65 185,65" fill="url(#sauce)" stroke="${secondary}" stroke-width="2"/>
      <rect x="194" y="195" width="12" height="44" rx="4" fill="#fde68a"/>
      <circle cx="195" cy="110" r="4" fill="#16a34a"/><circle cx="208" cy="135" r="4" fill="#16a34a"/>
    `);
  }
  if (n.includes('brownie')) {
    return wrap(`
      <ellipse cx="200" cy="212" rx="130" ry="42" fill="#000" opacity="0.45"/>
      <ellipse cx="200" cy="202" rx="125" ry="38" fill="#e7e5e4"/>
      <rect x="140" y="135" width="120" height="65" rx="8" fill="#431407" stroke="#7c2d12" stroke-width="2"/>
      <circle cx="200" cy="126" r="32" fill="#fffbeb"/>
      <path d="M175 112 Q200 135 225 112" fill="none" stroke="#451a03" stroke-width="6" stroke-linecap="round"/>
    `);
  }
  if (n.includes('sorbet')) {
    return wrap(`
      <ellipse cx="200" cy="222" rx="115" ry="26" fill="#000" opacity="0.45"/>
      <path d="M125 155 Q125 215 200 215 Q275 215 275 155 Z" fill="#f8fafc"/>
      <circle cx="176" cy="142" r="34" fill="url(#sauce)"/>
      <circle cx="226" cy="146" r="32" fill="${secondary}"/>
      <ellipse cx="200" cy="108" rx="10" ry="5" fill="#16a34a" transform="rotate(-25 200 108)"/>
    `);
  }
  // Rasmalai / Halwa / Gulab Jamun
  return wrap(`
    <ellipse cx="200" cy="222" rx="125" ry="26" fill="#000" opacity="0.45"/>
    <path d="M100 150 Q100 225 200 225 Q300 225 300 150 Z" fill="#eab308"/>
    <ellipse cx="200" cy="150" rx="100" ry="34" fill="#ca8a04"/>
    <ellipse cx="200" cy="152" rx="90" ry="28" fill="url(#sauce)"/>
    <circle cx="172" cy="146" r="28" fill="${secondary}" stroke="${accent}" stroke-width="2"/>
    <circle cx="228" cy="148" r="28" fill="${secondary}" stroke="${accent}" stroke-width="2"/>
    <circle cx="174" cy="138" r="4" fill="#16a34a"/><circle cx="226" cy="140" r="4" fill="#16a34a"/>
  `);
}

function slugFileName(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + '.svg'
  );
}

async function main() {
  fs.mkdirSync(DISHES_DIR, { recursive: true });

  const items = await prisma.menuItem.findMany({
    select: { id: true, name: true, code: true },
  });

  // Keep the 3 real photos for exact flagship dishes
  const exactPhotoMap = {
    'Paneer Tikka': '/dishes/paneer-tikka.jpg',
    'Chicken Tandoori': '/dishes/chicken-tandoori.jpg',
    'Veg Dum Biryani': '/dishes/biryani-naan.jpg',
  };

  let generatedCount = 0;
  for (const item of items) {
    if (exactPhotoMap[item.name]) {
      await prisma.menuItem.update({
        where: { id: item.id },
        data: { imageUrl: exactPhotoMap[item.name] },
      });
      continue;
    }

    const fileName = slugFileName(item.name);
    const fullPath = path.join(DISHES_DIR, fileName);
    if (!fs.existsSync(fullPath)) {
      const theme = getFlavorTheme(item.name);
      const svg = renderSvgForDish(item.name, theme);
      fs.writeFileSync(fullPath, svg, 'utf8');
      generatedCount++;
    }

    await prisma.menuItem.update({
      where: { id: item.id },
      data: { imageUrl: `/dishes/${fileName}` },
    });
  }

  console.log(`Generated ${generatedCount} unique dish SVG images and updated ${items.length} menu items in MySQL!`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
