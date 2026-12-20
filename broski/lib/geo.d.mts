export const ALPS: { countries: string[]; bbox: number[] };
export const MIN_KM: number;
export const AIRPORTS: { code: string; name: string; lat: number; lon: number }[];
export function slug(s: string): string;
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number;
export function driveHours(straightKm: number): number;
export function centroid(g: any): number[] | null;
