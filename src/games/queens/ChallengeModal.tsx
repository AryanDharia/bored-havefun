import React, { useState } from 'react';
import { X, Copy, Check, Share2, Link2, AlertCircle } from 'lucide-react';
import {
  buildChallengeUrl,
  decodeChallengeCode,
  encodeChallengeCode,
} from './challengeCodec';
import { sounds } from '../../lib/audio';
import type { PuzzleBoard } from './types';

interface ChallengeModalProps {
  isOpen: boolean;
  initialTab?: 'share' | 'join';
  boardToShare: PuzzleBoard | null;
  creatorTime?: number;
  creatorMistakes?: number;
  onClose: () => void;
  onLoadChallenge: (
    board: PuzzleBoard,
    creatorTime?: number,
    creatorMistakes?: number
  ) => void;
}

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  isOpen,
  initialTab = 'share',
  boardToShare,
  creatorTime,
  creatorMistakes,
  onClose,
  onLoadChallenge,
}) => {
  const [tab, setTab] = useState<'share' | 'join'>(initialTab);
  const [title, setTitle] = useState<string>(boardToShare?.title || 'Beat My Queens Board!');
  const [creator, setCreator] = useState<string>(boardToShare?.creator || '');
  const [joinInput, setJoinInput] = useState<string>('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'url' | 'code' | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setTitle(boardToShare?.title || 'Beat My Queens Board!');
      setCreator(boardToShare?.creator || '');
      setJoinError(null);
    }
  }, [isOpen, initialTab, boardToShare]);

  if (!isOpen) return null;

  const challengeCode = boardToShare
    ? encodeChallengeCode({
        size: boardToShare.size,
        regions: boardToShare.regions,
        palette: boardToShare.palette,
        title,
        creator: creator || 'Friend',
        creatorTime,
        creatorMistakes,
      })
    : '';

  const shareUrl = challengeCode ? buildChallengeUrl(challengeCode) : '';

  const copyText = async (text: string, type: 'url' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      sounds.playScore();
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      sounds.playClick();
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodeChallengeCode(joinInput);
    if (!decoded.valid || !decoded.board) {
      sounds.playHit();
      setJoinError(decoded.error || 'Could not load challenge.');
      return;
    }
    sounds.playScore();
    onLoadChallenge(decoded.board, decoded.creatorTime, decoded.creatorMistakes);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-[#111422] border border-white/15 p-5 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-white">Challenge a Friend</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('share')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              tab === 'share'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Share This Board
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              tab === 'join'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Load Friend&apos;s Code
          </button>
        </div>

        {tab === 'share' ? (
          boardToShare ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-slate-400">
                Share this exact {boardToShare.size}×{boardToShare.size} puzzle asynchronously via URL or puzzle code.
              </p>

              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-semibold text-slate-300">
                  Challenge Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={40}
                  className="px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-semibold text-slate-300">
                  Your Name / Nickname
                </label>
                <input
                  type="text"
                  value={creator}
                  onChange={(e) => setCreator(e.target.value)}
                  maxLength={24}
                  placeholder="Enter your nickname"
                  className="px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              {creatorTime !== undefined && (
                <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                  Includes your benchmark: <strong>{creatorTime}s</strong> •{' '}
                  <strong>{creatorMistakes ?? 0}</strong> mistakes
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => copyText(shareUrl, 'url')}
                  className="py-2.5 px-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedType === 'url' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  {copiedType === 'url' ? 'URL Copied!' : 'Copy Share URL'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(challengeCode, 'code')}
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-white/10 cursor-pointer"
                >
                  {copiedType === 'code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedType === 'code' ? 'Code Copied!' : 'Copy Code'}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-4 text-center">
              Load or create a puzzle first to share a challenge.
            </p>
          )
        ) : (
          <form onSubmit={handleJoinSubmit} className="flex flex-col gap-3">
            <p className="text-xs text-slate-400">
              Paste a friend&apos;s shareable Queens URL or <code className="text-orange-300">QN1:...</code> puzzle code to play their exact board.
            </p>
            <textarea
              rows={3}
              value={joinInput}
              onChange={(e) => {
                setJoinInput(e.target.value);
                setJoinError(null);
              }}
              placeholder="Paste challenge URL or QN1:... code here"
              className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-orange-500"
            />
            {joinError && (
              <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{joinError}</span>
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
            >
              Load Challenge Board
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
