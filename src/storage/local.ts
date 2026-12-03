import { defaultTraining, type TrainingState } from '../training/model';
const KEY = 'godchess.training.v1';
export function loadTraining(): TrainingState { try { return { ...defaultTraining, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return defaultTraining; } }
export function saveTraining(value: TrainingState) { localStorage.setItem(KEY, JSON.stringify(value)); }

let database: IDBDatabase | undefined;
export function openTrainingDb(): Promise<IDBDatabase> { return new Promise((resolve, reject) => { const request = indexedDB.open('godchess-training', 1); request.onupgradeneeded = () => request.result.createObjectStore('errors', { keyPath: 'id' }); request.onsuccess = () => { database = request.result; resolve(database); }; request.onerror = () => reject(request.error); }); }
export async function addError(entry: object) { const db = database ?? await openTrainingDb(); db.transaction('errors', 'readwrite').objectStore('errors').add(entry); }
export async function addPuzzleAttempt(entry: { puzzleId: string; solved: boolean; rating: number; createdAt: string; move?: string }) { return addError({ ...entry, id: `puzzle-${entry.puzzleId}-${entry.createdAt}` }); }
export async function addCctAttempt(entry: { puzzleId: string; valid: boolean; checks: string[]; captures: string[]; threats: string[]; createdAt: string }) { return addError({ ...entry, id: `cct-${entry.puzzleId}-${entry.createdAt}` }); }
const REFLECTIONS_KEY = 'godchess.reflections.v1';
export async function addReflection(entry: { reflection: string; result: string; createdAt: string }) {
  const value = { ...entry, id: `reflection-${entry.createdAt}-${Math.random().toString(36).slice(2)}` };
  try { return await addError(value); } catch {
    try { const saved = JSON.parse(localStorage.getItem(REFLECTIONS_KEY) ?? '[]') as TrainingLogEntry[]; localStorage.setItem(REFLECTIONS_KEY, JSON.stringify([value, ...saved].slice(0, 100))); } catch { /* both stores unavailable */ }
  }
}
export type TrainingLogEntry = { id: string; createdAt: string; puzzleId?: string; solved?: boolean; valid?: boolean; rating?: number; move?: string; reflection?: string; result?: string };
const fallbackReflections = (): TrainingLogEntry[] => { try { return JSON.parse(localStorage.getItem(REFLECTIONS_KEY) ?? '[]') as TrainingLogEntry[]; } catch { return []; } };
/** Most recent puzzle and CCT attempts, newest first. */
export async function listTrainingLog(limit = 40): Promise<TrainingLogEntry[]> {
let db: IDBDatabase;
try { db = database ?? await openTrainingDb(); } catch { return fallbackReflections().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit); }
  return new Promise((resolve, reject) => {
    const request = db.transaction('errors', 'readonly').objectStore('errors').getAll();
 request.onsuccess = () => resolve([...request.result as TrainingLogEntry[], ...fallbackReflections()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit));
 request.onerror = () => resolve(fallbackReflections().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit));
  });
}
