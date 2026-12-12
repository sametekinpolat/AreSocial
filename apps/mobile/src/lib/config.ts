/**
 * Where the API lives (#162). Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`
 * (see `.env.example`). Only a local address for now; staging and production
 * get their own values later.
 */
const raw = process.env.EXPO_PUBLIC_API_URL;

export const API_URL = raw?.replace(/\/+$/, "") ?? "";

export const isApiConfigured = API_URL.length > 0;
