export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_VITE_API_URL ||
  "/api";

export const DOCUMENT_API_URL =
  process.env.NEXT_PUBLIC_DOCUMENT_API_URL ||
  process.env.NEXT_PUBLIC_VITE_DOCUMENT_API_URL ||
  "http://localhost:5000";
