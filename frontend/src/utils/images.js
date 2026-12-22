import {apiFetch} from "./client.js";
import {translate as t} from "../i18n/i18n.js";

const API_URL = import.meta.env.VITE_API_URL;
const STORED_PREFIX = "/images/";
const MAX_BYTES = 10 * 1024 * 1024;

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

export const imageSrc = (stored) => stored?.startsWith(STORED_PREFIX) ? `${API_URL}${stored}` : stored;

export const storedSrc = (src) => src?.startsWith(`${API_URL}${STORED_PREFIX}`) ? src.slice(API_URL.length) : src;

export const thumbSrc = (id) => `${API_URL}/images/${id}/thumb`;

export const avatarSrc = (id) => `${API_URL}/avatars/${id}`;

export function validateImage(file) {
  if (!file.type.startsWith("image/")) throw new Error(t("El archivo no es una imagen"));
  if (file.size > MAX_BYTES) throw new Error(t("La imagen pesa más de 10 MB"));
}

export async function uploadAvatar(file) {
  validateImage(file);
  const body = new FormData();
  body.append("file", file);
  const res = await apiFetch("/users/me/avatar", {method: "PUT", body});
  const data = await res.json().catch(() => ({}));
  if (res.status === 413) throw new Error(t("La imagen pesa más de 10 MB"));
  if (!res.ok) throw new Error(data.error ?? t("No se pudo subir la foto"));
  return data.avatar_id;
}

export async function removeAvatar() {
  const res = await apiFetch("/users/me/avatar", {method: "DELETE"});
  if (!res.ok) throw new Error(t("No se pudo quitar la foto"));
}

export async function uploadImage(noteId, file) {
  validateImage(file);
  const body = new FormData();
  body.append("file", file);
  const res = await apiFetch(`/notes/${noteId}/images`, {method: "POST", body});
  const data = await res.json().catch(() => ({}));
  if (res.status === 413) throw new Error(t("La imagen pesa más de 10 MB"));
  if (!res.ok) throw new Error(data.error ?? t("No se pudo subir la imagen"));
  return data;
}

export async function searchUnsplash(query, page, signal) {
  const res = await apiFetch(`/unsplash/search?q=${encodeURIComponent(query)}&page=${page}`, {signal});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? t("No se pudo buscar en Unsplash"));
  return data;
}

export async function importUnsplash(noteId, photoId) {
  const res = await apiFetch(`/notes/${noteId}/unsplash`, {method: "POST", body: JSON.stringify({photo_id: photoId})});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? t("No se pudo traer la foto"));
  return data;
}
