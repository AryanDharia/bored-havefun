const BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
  '/';

const basePrefix = BASE.endsWith('/') ? BASE : `${BASE}/`;
const assetUrl = (file: string) => `${basePrefix}games/formula-apex/${file}`;

export const AUTHORIZED_ASSETS = {
  emblemRedBullUrl: assetUrl('emblema-red-bull-128.png'),
  maxVerstappenUrl: assetUrl('max-verstappen.png'),
  redBullSideCarUrl: assetUrl('redbullracing.png'),
  curva15DirUrl: assetUrl('curva-15-dir.png'),
  curva15EsqUrl: assetUrl('curva-15-esq.png'),
  curva30DirUrl: assetUrl('curva-30-dir.png'),
  curva30EsqUrl: assetUrl('curva-30-esq.png'),
  curvaForteDirUrl: assetUrl('curva-forte-dir.png'),
  curvaForteEsqUrl: assetUrl('curva-forte-esq.png'),
} as const;

export const TEAM_SPRITE_FOLDERS: Record<string, string> = {
  'red-bull-racing': 'Navy_blue',
  'apex-scuderia': 'Red',
  'silver-arrow-pb': 'Silver_black',
  'velocity-bull': 'White n Blue',
  'papaya-gt': 'Orange',
  'emerald-gp': 'Peacock_Green',
  'cobalt-williams': 'Blue',
  'alpine-azure': 'Pink_blue',
  'nova-american': 'Black n white',
};

export const teamSpriteUrl = (folder: string, file: string): string =>
  `${basePrefix}games/formula-apex/cars/Pictures/${encodeURIComponent(folder)}/${file}`;

export interface NormalizedSprite {
  img: HTMLImageElement;
  /** Non-transparent artwork crop X */
  sx: number;
  /** Non-transparent artwork crop Y */
  sy: number;
  /** Non-transparent artwork width */
  sw: number;
  /** Non-transparent artwork height */
  sh: number;
}

export interface TeamSpriteSet {
  straight: NormalizedSprite;
  turn15Right: NormalizedSprite;
  turn15Left: NormalizedSprite;
  turn30Right: NormalizedSprite;
  turn30Left: NormalizedSprite;
  turnHardRight: NormalizedSprite;
  turnHardLeft: NormalizedSprite;
  ready: boolean;
}

export interface PreloadedRedBullSprites {
  curva15Dir: NormalizedSprite;
  curva15Esq: NormalizedSprite;
  curva30Dir: NormalizedSprite;
  curva30Esq: NormalizedSprite;
  curvaForteDir: NormalizedSprite;
  curvaForteEsq: NormalizedSprite;
  emblemRedBull: HTMLImageElement;
  maxVerstappen: HTMLImageElement;
  redBullSideCar: HTMLImageElement;
  ready: boolean;
}

let cachedSprites: PreloadedRedBullSprites | null = null;
let preloadPromise: Promise<PreloadedRedBullSprites> | null = null;

const TEAM_SPRITE_CACHE = new Map<string, TeamSpriteSet>();
let allTeamsPromise: Promise<void> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => resolve(img);
    img.src = src;
  });
}

function computeNormalizedSprite(img: HTMLImageElement): NormalizedSprite {
  const w = img.naturalWidth || 352;
  const h = img.naturalHeight || 176;
  if (typeof document === 'undefined' || img.naturalWidth === 0) {
    return { img, sx: 0, sy: 0, sw: w, sh: h };
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { img, sx: 0, sy: 0, sw: w, sh: h };
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[rowOffset + x * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) {
      return { img, sx: 0, sy: 0, sw: w, sh: h };
    }
    return {
      img,
      sx: minX,
      sy: minY,
      sw: maxX - minX + 1,
      sh: maxY - minY + 1,
    };
  } catch {
    return { img, sx: 0, sy: 0, sw: w, sh: h };
  }
}

export function preloadRedBullSprites(): Promise<PreloadedRedBullSprites> {
  if (cachedSprites?.ready) return Promise.resolve(cachedSprites);
  if (preloadPromise) return preloadPromise;

  preloadPromise = Promise.all([
    loadImage(AUTHORIZED_ASSETS.curva15DirUrl),
    loadImage(AUTHORIZED_ASSETS.curva15EsqUrl),
    loadImage(AUTHORIZED_ASSETS.curva30DirUrl),
    loadImage(AUTHORIZED_ASSETS.curva30EsqUrl),
    loadImage(AUTHORIZED_ASSETS.curvaForteDirUrl),
    loadImage(AUTHORIZED_ASSETS.curvaForteEsqUrl),
    loadImage(AUTHORIZED_ASSETS.emblemRedBullUrl),
    loadImage(AUTHORIZED_ASSETS.maxVerstappenUrl),
    loadImage(AUTHORIZED_ASSETS.redBullSideCarUrl),
  ]).then(([c15d, c15e, c30d, c30e, cfd, cfe, emb, maxP, side]) => {
    cachedSprites = {
      curva15Dir: computeNormalizedSprite(c15d),
      curva15Esq: computeNormalizedSprite(c15e),
      curva30Dir: computeNormalizedSprite(c30d),
      curva30Esq: computeNormalizedSprite(c30e),
      curvaForteDir: computeNormalizedSprite(cfd),
      curvaForteEsq: computeNormalizedSprite(cfe),
      emblemRedBull: emb,
      maxVerstappen: maxP,
      redBullSideCar: side,
      ready: true,
    };
    return cachedSprites;
  });

  return preloadPromise;
}

export function preloadAllTeamSprites(): Promise<void> {
  if (allTeamsPromise) return allTeamsPromise;

  allTeamsPromise = Promise.all(
    Object.entries(TEAM_SPRITE_FOLDERS).map(async ([teamId, folder]) => {
      const [
        straight,
        turn15Right,
        turn15Left,
        turn30Right,
        turn30Left,
        turnHardRight,
        turnHardLeft,
      ] = await Promise.all([
        loadImage(teamSpriteUrl(folder, 'traseira-reto.png')),
        loadImage(teamSpriteUrl(folder, 'curva-15-dir.png')),
        loadImage(teamSpriteUrl(folder, 'curva-15-esq.png')),
        loadImage(teamSpriteUrl(folder, 'curva-30-dir.png')),
        loadImage(teamSpriteUrl(folder, 'curva-30-esq.png')),
        loadImage(teamSpriteUrl(folder, 'curva-forte-dir.png')),
        loadImage(teamSpriteUrl(folder, 'curva-forte-esq.png')),
      ]);

      TEAM_SPRITE_CACHE.set(teamId, {
        straight: computeNormalizedSprite(straight),
        turn15Right: computeNormalizedSprite(turn15Right),
        turn15Left: computeNormalizedSprite(turn15Left),
        turn30Right: computeNormalizedSprite(turn30Right),
        turn30Left: computeNormalizedSprite(turn30Left),
        turnHardRight: computeNormalizedSprite(turnHardRight),
        turnHardLeft: computeNormalizedSprite(turnHardLeft),
        ready: straight.naturalWidth > 0,
      });
    }),
  ).then(() => {});

  return allTeamsPromise;
}

export function getTeamSpriteSet(teamId: string): TeamSpriteSet | null {
  return TEAM_SPRITE_CACHE.get(teamId) ?? null;
}

export function getCachedRedBullSprites(): PreloadedRedBullSprites | null {
  return cachedSprites;
}
