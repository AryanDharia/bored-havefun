import { validateCustomRegions } from './solver';
import type { ChallengePayload, PuzzleBoard } from './types';

const CODE_PREFIX = 'QN1:';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export interface EncodeChallengeInput {
  size: number;
  regions: number[][];
  palette?: number[];
  title: string;
  creator: string;
  creatorTime?: number;
  creatorMistakes?: number;
}

export function encodeChallengeCode(input: EncodeChallengeInput): string {
  const flatRegions: number[] = [];
  for (let r = 0; r < input.size; r++) {
    for (let c = 0; c < input.size; c++) {
      flatRegions.push(input.regions[r][c]);
    }
  }

  const payload: ChallengePayload = {
    v: 1,
    n: input.size,
    r: flatRegions,
    p: input.palette,
    t: input.title.trim() || 'Custom Queens Challenge',
    c: input.creator.trim() || 'Anonymous',
    ...(input.creatorTime !== undefined ? { time: Math.max(0, Math.round(input.creatorTime)) } : {}),
    ...(input.creatorMistakes !== undefined ? { m: Math.max(0, Math.round(input.creatorMistakes)) } : {}),
  };

  return CODE_PREFIX + toBase64Url(JSON.stringify(payload));
}

export function buildChallengeUrl(code: string): string {
  if (typeof window === 'undefined') return `#/games/queens?c=${encodeURIComponent(code)}`;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/games/queens?c=${encodeURIComponent(code)}`;
}

export function extractChallengeCodeFromInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';

  // Check if it's a URL containing ?c= or &c=
  const match = trimmed.match(/[?&]c=([^&#]+)/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }

  return trimmed;
}

export interface DecodedChallengeResult {
  valid: boolean;
  error?: string;
  board?: PuzzleBoard;
  creatorTime?: number;
  creatorMistakes?: number;
  code?: string;
}

export function decodeChallengeCode(rawInput: string): DecodedChallengeResult {
  const extracted = extractChallengeCodeFromInput(rawInput);
  if (!extracted) {
    return { valid: false, error: 'Please enter a Queens challenge code or URL.' };
  }

  const token = extracted.startsWith(CODE_PREFIX)
    ? extracted.slice(CODE_PREFIX.length)
    : extracted;

  let parsed: ChallengePayload;
  try {
    const json = fromBase64Url(token);
    parsed = JSON.parse(json) as ChallengePayload;
  } catch {
    return { valid: false, error: 'Invalid or corrupted challenge code.' };
  }

  if (
    !parsed ||
    parsed.v !== 1 ||
    typeof parsed.n !== 'number' ||
    parsed.n < 5 ||
    parsed.n > 10 ||
    !Array.isArray(parsed.r) ||
    parsed.r.length !== parsed.n * parsed.n
  ) {
    return { valid: false, error: 'Challenge data format is invalid.' };
  }

  const n = parsed.n;
  const regions: number[][] = [];
  for (let r = 0; r < n; r++) {
    regions.push(parsed.r.slice(r * n, (r + 1) * n));
  }

  const validation = validateCustomRegions(regions);
  if (!validation.valid || !validation.solution) {
    return {
      valid: false,
      error: validation.reason || 'Challenge board does not have a unique valid solution.',
    };
  }

  const board: PuzzleBoard = {
    id: `challenge-${token.slice(0, 12)}`,
    size: n,
    regions,
    solution: validation.solution,
    palette: Array.isArray(parsed.p) && parsed.p.length === n ? parsed.p : undefined,
    mode: 'challenge',
    difficulty: 'custom',
    title: typeof parsed.t === 'string' && parsed.t.trim() ? parsed.t.trim() : 'Friend Challenge',
    creator: typeof parsed.c === 'string' && parsed.c.trim() ? parsed.c.trim() : 'Friend',
  };

  return {
    valid: true,
    board,
    creatorTime: typeof parsed.time === 'number' ? parsed.time : undefined,
    creatorMistakes: typeof parsed.m === 'number' ? parsed.m : undefined,
    code: extracted.startsWith(CODE_PREFIX) ? extracted : CODE_PREFIX + token,
  };
}
