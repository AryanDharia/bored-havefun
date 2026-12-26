import type { GameInfo } from '../types';

export const SITE_NAME = 'Bored Have Fun';
export const SITE_URL = 'https://bored-havefun.vercel.app';
export const HOME_TITLE = 'Bored Have Fun – Free Online Games to Play Anytime';
export const HOME_DESCRIPTION =
  'Take a break and have fun with Bored Have Fun! Discover free online browser games, arcade challenges, racing games, puzzles and more. No downloads required.';

const DYNAMIC_LD_ID = 'bhf-dynamic-ldjson';

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function removeDynamicJsonLd(): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(DYNAMIC_LD_ID);
  if (existing) existing.remove();
}

function setDynamicJsonLd(payload: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;
  let script = document.getElementById(DYNAMIC_LD_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = DYNAMIC_LD_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function applyHomeSeo(): void {
  if (typeof document === 'undefined') return;
  const url = `${SITE_URL}/`;
  document.title = HOME_TITLE;
  setMetaTag('name', 'description', HOME_DESCRIPTION);
  setMetaTag('property', 'og:title', HOME_TITLE);
  setMetaTag('property', 'og:description', HOME_DESCRIPTION);
  setMetaTag('property', 'og:url', url);
  setMetaTag('name', 'twitter:title', HOME_TITLE);
  setMetaTag('name', 'twitter:description', HOME_DESCRIPTION);
  setCanonical(url);
  removeDynamicJsonLd();
}

export function applyGameSeo(game: GameInfo): void {
  if (typeof document === 'undefined') return;
  const url = `${SITE_URL}/games/${game.id}`;
  const title = `${game.name} – Play Free Online | ${SITE_NAME}`;
  const rawDesc = game.description.trim();
  const suffix = ` Play ${game.name} free in your browser on ${SITE_NAME}—no downloads required.`;
  const description = rawDesc.length > 135 ? rawDesc : `${rawDesc}${suffix}`;

  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:url', url);
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);
  setCanonical(url);

  const isMulti =
    game.playerCount.includes('2') ||
    game.playerCount.includes('4') ||
    game.playerCount.includes('6') ||
    game.playerCount.includes('8');

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: game.name,
    description: rawDesc,
    url,
    genre: [game.category, ...(game.additionalCategories ?? [])],
    gamePlatform: 'Web Browser',
    applicationCategory: 'Game',
    playMode: isMulti ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer',
    isAccessibleForFree: true,
    inLanguage: 'en',
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: `${SITE_URL}/`,
    },
  };

  setDynamicJsonLd(jsonLd);
}
