/**
 * Typed API client — all calls to the FastAPI backend.
 * Every request attaches the Supabase JWT automatically.
 */
import { getToken } from "./supabase";

const BASE = import.meta.env.VITE_API_URL ?? "";

async function request(path, options = {}) {
  const token = await getToken();
  const headers = {
    ...(options.headers ?? {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

// ── Upload ────────────────────────────────────────────────────────────────────

/** Upload a single PDF file. Returns { source_id, status, message }. */
export async function uploadPdf(file, onProgress) {
  const token = await getToken();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE}/api/upload`);
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText));
      else reject(new Error(`Upload failed: ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("Network error"));
    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

// ── Sources ───────────────────────────────────────────────────────────────────

export async function listSources() {
  return request("/api/sources");
}

export async function deleteSource(sourceId) {
  return request(`/api/sources/${sourceId}`, { method: "DELETE" });
}

export async function pollSourceStatus(sourceId) {
  return request(`/api/sources/${sourceId}/status`);
}

// ── Questions ─────────────────────────────────────────────────────────────────

/**
 * @param {{ search?, topics?, difficulty?, source_ids?, page?, page_size? }} params
 * @returns {{ items: Question[], total: number }}
 */
export async function listQuestions(params = {}) {
  const qs = new URLSearchParams();
  if (params.search)      qs.set("search", params.search);
  if (params.page)        qs.set("page", params.page);
  if (params.page_size)   qs.set("page_size", params.page_size);
  (params.topics     ?? []).forEach((t) => qs.append("topics", t));
  (params.difficulty ?? []).forEach((d) => qs.append("difficulty", d));
  (params.source_ids ?? []).forEach((s) => qs.append("source_ids", s));
  return request(`/api/questions?${qs}`);
}

export async function getQuestion(id) {
  return request(`/api/questions/${id}`);
}

// ── Topics ────────────────────────────────────────────────────────────────────

export async function listTopics() {
  return request("/api/topics");
}
