import type { SignedMeta } from './randomSigned';

export type DivinationDeckId = 'tarot' | 'lenormand';

export type TarotStyleId =
  | 'rws-1909'
  | 'celestial-gold'
  | 'marseille-1760'
  | 'thoth-rosy';

export type LenormandStyleId =
  | 'blue-owl'
  | 'red-owl'
  | 'dondorf-1880'
  | 'gilded-reverie';

export type TarotSuit = 'major' | 'wands' | 'cups' | 'swords' | 'pentacles';

export type TarotArcana = 'major' | 'minor';

export type TarotElement = '风' | '火' | '水' | '土';

export type TarotDeckScope = 'full' | 'major';

export type TarotSpreadId =
  | 'single'
  | 'three-time'
  | 'two-choices'
  | 'four-seasons';

export type LenormandSpreadId = 'single' | 'line-3' | 'line-5' | 'box-9';

export type PlayingCardSuit = 'hearts' | 'diamonds' | 'spades' | 'clubs';

export type LenormandPolarity = 'positive' | 'neutral' | 'negative';

export interface TarotCardMeta {
  id: number;
  arcana: TarotArcana;
  suit: TarotSuit;
  rank: number;
  roman: string;
  nameZh: string;
  nameEn: string;
  element: TarotElement;
  shortMeaning: string;
}

export interface LenormandPlayingCardMeta {
  suit: PlayingCardSuit;
  rank: string;
  label: string;
}

export interface LenormandPlayingCardDetail extends LenormandPlayingCardMeta {
  suitHint: string;
}

export interface LenormandCardMeta {
  id: number;
  nameZh: string;
  nameEn: string;
  playingCard: LenormandPlayingCardMeta;
  polarity: LenormandPolarity;
  motto: string;
}

export interface SpreadSlotPoolDef {
  id: string;
  label: string;
  minId: number;
  maxId: number;
  suit?: TarotSuit;
}

export interface SpreadSlotDef {
  index: number;
  label: string;
  role: string;
  x: number;
  y: number;
  pool?: SpreadSlotPoolDef;
}

export interface TarotSpreadDef {
  id: TarotSpreadId;
  name: string;
  cardCount: number;
  tagline: string;
  description: string;
  bestFor: string[];
  restrictions: string[];
  requiresFullDeck?: boolean;
  grouped?: boolean;
  slots: SpreadSlotDef[];
  boardAspect: string;
}

export interface LenormandSpreadDef {
  id: LenormandSpreadId;
  name: string;
  cardCount: number;
  tagline: string;
  description: string;
  bestFor: string[];
  restrictions: string[];
  requiresFullDeck?: boolean;
  grouped?: boolean;
  slots: SpreadSlotDef[];
  boardAspect: string;
}

export interface DeckStyleDef<T extends string = string> {
  id: T;
  name: string;
  era: string;
  origin: string;
  frontDesc: string;
  backDesc: string;
  swatchColors: [string, string, string];
}

export interface DeckIntroDef {
  title: string;
  subtitle: string;
  origin: string;
  principle: string;
  usageTips: string[];
  note?: string;
}

export interface TarotOrientationReading {
  keywords: string[];
  summary: string;
  meaning: string;
  love: string;
  career: string;
  wealth: string;
  advice: string;
}

export interface TarotCardDetail {
  id: number;
  arcana: TarotArcana;
  suit: TarotSuit;
  rank: number;
  roman: string;
  nameZh: string;
  nameEn: string;
  element: TarotElement;
  astrology: string;
  symbolism: string;
  upright: TarotOrientationReading;
  reversed: TarotOrientationReading;
  reflectionQuestion: string;
}

export interface TarotDataset {
  deckId: 'tarot';
  version: string;
  totalCards: number;
  cards: TarotCardDetail[];
}

export interface LenormandDomains {
  love: string;
  career: string;
  wealth: string;
  timing: string;
}

export interface LenormandCardDetail {
  id: number;
  nameZh: string;
  nameEn: string;
  playingCard: LenormandPlayingCardDetail;
  polarity: LenormandPolarity;
  polarityLabel: string;
  motto: string;
  keywords: string[];
  summary: string;
  meaning: string;
  nounPhrase: string;
  modifierPhrase: string;
  combinationTip: string;
  domains: LenormandDomains;
  advice: string;
}

export interface LenormandDataset {
  deckId: 'lenormand';
  version: string;
  totalCards: number;
  cards: LenormandCardDetail[];
}

export interface DrawnTarotCard {
  slotIndex: number;
  cardId: number;
  reversed: boolean;
}

export interface DrawnLenormandCard {
  slotIndex: number;
  cardId: number;
}

export interface TarotReadingRecord {
  id: string;
  createdAt: string;
  spreadId: TarotSpreadId;
  styleId: TarotStyleId;
  mode: 'auto' | 'manual';
  deckScope?: TarotDeckScope;
  allowReversed?: boolean;
  cards: DrawnTarotCard[];
  meta: SignedMeta;
  shuffleSerials?: number[];
}

export interface LenormandReadingRecord {
  id: string;
  createdAt: string;
  spreadId: LenormandSpreadId;
  styleId: LenormandStyleId;
  mode: 'auto' | 'manual';
  cards: DrawnLenormandCard[];
  meta: SignedMeta;
  shuffleSerials?: number[];
}

export interface DrumCardSlot {
  cardId: number;
  reversed: boolean;
}

export interface DrumGroupDeck {
  slotIndex: number;
  groupId: string;
  label: string;
  cards: DrumCardSlot[];
}

export interface TarotDrawOptions {
  deckScope: TarotDeckScope;
  allowReversed: boolean;
}

export interface TarotShuffleOptions extends TarotDrawOptions {
  excludeIds?: number[];
  unpickedSlotIndices?: number[];
}

export interface TarotDrawResult {
  cards: DrawnTarotCard[];
  meta: SignedMeta;
}

export interface LenormandDrawResult {
  cards: DrawnLenormandCard[];
  meta: SignedMeta;
}

export interface TarotShuffleResult {
  cards: DrumCardSlot[];
  groups?: DrumGroupDeck[];
  meta: SignedMeta;
}

export interface LenormandShuffleResult {
  cards: DrumCardSlot[];
  meta: SignedMeta;
}

export interface LenormandPairLink {
  fromSlotIndex: number;
  toSlotIndex: number;
  fromCardId: number;
  toCardId: number;
  label: string;
}

export interface LenormandMirrorPair {
  leftSlotIndex: number;
  rightSlotIndex: number;
  leftCardId: number;
  rightCardId: number;
  label: string;
}

export interface LenormandLineGroup {
  id: string;
  label: string;
  slotIndices: number[];
  cardIds: number[];
}

export interface LenormandBox9Structure {
  center: DrawnLenormandCard | null;
  rows: LenormandLineGroup[];
  cols: LenormandLineGroup[];
  diagonals: LenormandLineGroup[];
  corners: DrawnLenormandCard[];
}

export interface LenormandReadingStructure {
  spreadId: LenormandSpreadId;
  focusIndex: number | null;
  focusCard: DrawnLenormandCard | null;
  pairs: LenormandPairLink[];
  mirrors: LenormandMirrorPair[];
  box9?: LenormandBox9Structure;
  polarityCounts: Record<LenormandPolarity, number>;
}

export interface TarotSpreadSummary {
  totalCards: number;
  uprightCount: number;
  reversedCount: number;
  reversedRatio: number;
  majorCount: number;
  minorCount: number;
  elements: Record<TarotElement, number>;
  dominantElements: TarotElement[];
  suits: Record<TarotSuit, number>;
}

export type DivinationCardRoute =
  | { deck: 'tarot'; view: 'interpret'; recordId: string }
  | { deck: 'tarot'; view: 'card'; cardId: number; reversed: boolean }
  | { deck: 'lenormand'; view: 'interpret'; recordId: string }
  | { deck: 'lenormand'; view: 'card'; cardId: number };
