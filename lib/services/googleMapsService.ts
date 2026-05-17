import appConfig from '../../geocoding_config.json';
import { supabase } from '../supabase';

export interface DistanceMatrixResult {
  distances: number[][]; // Distances in kilometers
  durations: number[][]; // Durations in minutes
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

// Helper to log errors to both Supabase and Local File System
export async function logSystemError(message: string, details?: any) {
  console.error(message, details);
  
  // 1. Try to log to local file via Expo API route
  try {
    // Determine the base URL (works primarily in web/simulator environments during dev)
    // If the API route is running, it will catch this and write to C:\Users\user\Documents\FYP\FYP-Expo\logs
    const baseUrl = typeof window !== 'undefined' && window.location ? window.location.origin : 'http://localhost:8081';
    await fetch(`${baseUrl}/api/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ level: 'ERROR', source: 'GoogleMapsAPI', message, details })
    });
  } catch (e) {
    // API route might not be enabled or reachable
  }

  // 2. Log to Supabase (System_Logs)
  try {
    await supabase.from('system_logs').insert({
      level: 'ERROR',
      source: 'GoogleMapsAPI',
      message: message,
      details: details
    });
  } catch (e) {
    // Ignore Supabase log failure to prevent infinite loops
  }
}

// Simple in-memory cache to prevent redundant API calls during the same session
const cache: Record<string, DistanceMatrixResult> = {};

function generateCacheKey(points: Coordinates[]): string {
  return points.map(p => `${p.latitude.toFixed(5)},${p.longitude.toFixed(5)}`).join('|');
}

/**
 * Fetches a distance matrix using the Google Maps API.
 * Uses a batching approach or simply a single API call if small enough.
 * For N points, the matrix will be NxN.
 */
export async function fetchDistanceMatrix(points: Coordinates[]): Promise<DistanceMatrixResult | null> {
  const useGoogleMaps = (appConfig as any).routing?.useGoogleMaps ?? false;

  // Removed API key check since OSRM doesn't need one!
  if (!useGoogleMaps) {
    return null;
  }

  if (points.length < 2) {
    return { distances: [[0]], durations: [[0]] };
  }

  const cacheKey = generateCacheKey(points);
  if (cache[cacheKey]) {
    return cache[cacheKey];
  }

  try {
    const MAX_ELEMENTS = 25;
    const n = points.length;
    const distances: number[][] = Array(n).fill(0).map(() => Array(n).fill(Infinity));
    const durations: number[][] = Array(n).fill(0).map(() => Array(n).fill(Infinity));

    // Chunking logic to handle OSRM Public API limits
    for (let i = 0; i < n; i += MAX_ELEMENTS) {
      for (let j = 0; j < n; j += MAX_ELEMENTS) {
        const originsChunk = points.slice(i, i + MAX_ELEMENTS);
        const destsChunk = points.slice(j, j + MAX_ELEMENTS);

        const allChunkPoints = [...originsChunk, ...destsChunk];
        // OSRM uses Longitude,Latitude
        const coordsStr = allChunkPoints.map(p => `${p.longitude},${p.latitude}`).join(';');
        
        const sourcesStr = originsChunk.map((_, idx) => idx).join(';');
        const destsStr = destsChunk.map((_, idx) => idx + originsChunk.length).join(';');

        const url = `http://router.project-osrm.org/table/v1/driving/${coordsStr}?sources=${sourcesStr}&destinations=${destsStr}&annotations=distance,duration`;

        const response = await fetch(url);
        const data = await response.json();

        if (data.code !== 'Ok') {
          await logSystemError(`OSRM API Error during chunk fetching`, { status: data.code, error_message: data.message });
          return null;
        }

        for (let r = 0; r < originsChunk.length; r++) {
          for (let c = 0; c < destsChunk.length; c++) {
            // OSRM returns distances in meters and durations in seconds
            distances[i + r][j + c] = data.distances[r][c] / 1000.0; // km
            durations[i + r][j + c] = data.durations[r][c] / 60.0; // mins
          }
        }
      }
    }

    const result = { distances, durations };
    cache[cacheKey] = result;
    return result;

  } catch (error: any) {
    await logSystemError('Failed to fetch distance matrix: Network or Parse Error', { message: error.message });
    return null;
  }
}
