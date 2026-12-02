"use client";
// Tiny IndexedDB key-value store. Courses can be several MB, more than localStorage allows.
import type { Course, ModuleProgress } from "./types";

const DB = "study-buddy";
const STORE = "kv";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const get = <T,>(k: string) => tx<T | undefined>("readonly", (s) => s.get(k) as IDBRequest<T | undefined>);
const set = (k: string, v: unknown) => tx("readwrite", (s) => s.put(v, k));
const del = (k: string) => tx("readwrite", (s) => s.delete(k));

export async function listCourses(): Promise<Course[]> {
  const ids = (await get<string[]>("course-ids")) ?? [];
  const courses = await Promise.all(ids.map((id) => get<Course>(`course:${id}`)));
  return courses.filter((c): c is Course => !!c).sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveCourse(c: Course) {
  await set(`course:${c.id}`, c);
  const ids = (await get<string[]>("course-ids")) ?? [];
  if (!ids.includes(c.id)) await set("course-ids", [...ids, c.id]);
}

export const getCourse = (id: string) => get<Course>(`course:${id}`);

export async function deleteCourse(c: Course) {
  await Promise.all(c.modules.map((_, i) => del(`progress:${c.id}:${i}`)));
  await del(`course:${c.id}`);
  const ids = (await get<string[]>("course-ids")) ?? [];
  await set("course-ids", ids.filter((x) => x !== c.id));
}

export async function getProgress(courseId: string, n: number): Promise<ModuleProgress[]> {
  return Promise.all(
    Array.from({ length: n }, async (_, i) => (await get<ModuleProgress>(`progress:${courseId}:${i}`)) ?? {}),
  );
}

export const saveProgress = (courseId: string, i: number, p: ModuleProgress) => set(`progress:${courseId}:${i}`, p);
