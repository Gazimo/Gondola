// Loose types for the ported scoring engine (engine.js).
import type { Answers } from "./types";
export const PRIO: any[]; export const SKILL: any[]; export const RIDE: any[]; export const OFFDAY: any[];
export const WEEKS: any[]; export const LODGING: any[]; export const NOVELTY: any[]; export const PRIO_FX: any;
export const RESORTS: any[]; export const RUNS: any; export const RUNS_NOTE: any; export const SOURCES: any[];
export const CRIT_LABEL: Record<string, string>;
export function groomedScore(km: number): number;
export function esc(s: any): string;
export function eur(n: number): string;
export function median(a: number[]): number | null;
export function share(a: any[], f: (x: any) => boolean): number;
export function isGem(r: any): boolean;
export function lodgePrice(r: any, style: string): number;
export function tripCost(r: any, nights: number, style: string): any;
export function groupParams(resps: any[]): any;
export function rankResorts(g: any, history?: Record<string, string[]>): any[];
export function clean(d: any): Answers;
