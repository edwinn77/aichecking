// ─── Preset Recycling Centers ───────────────────────────────────
// Add/edit your drop-off locations here. Each route will end at the nearest center.
export const kRecyclingCenters = [
  {
    name: 'Penang Green Recycling Hub',
    latitude: 5.4141,
    longitude: 100.3288,
  },
  {
    name: 'Bayan Lepas Recycling Center',
    latitude: 5.2975,
    longitude: 100.2536,
  },
  {
    name: 'Butterworth Recycling Depot',
    latitude: 5.3990,
    longitude: 100.3637,
  },
];

// ─── Shared Types ───────────────────────────────────────────────

export interface LocationPoint {
  latitude?: number | null;
  longitude?: number | null;
  [key: string]: any;
}

export interface OptimizedRouteResult {
  order: number[];
  totalDistanceKm: number;
  etas?: { arrivalMins: number, departureMins: number }[];
}

export interface PlannedRoute {
  driver: LocationPoint;
  pickups: LocationPoint[];
  recyclingCenter: LocationPoint;
  totalDistanceKm: number;
}

export interface VRPPlanResult {
  routes: PlannedRoute[];
  unassignedPickups: LocationPoint[];
  totalDrivers: number;
  totalDistanceKm: number;
  totalPickups: number;
  capacityShortfallKg?: number;
  recommendedAdditionalDrivers?: number;
}

// ─── Haversine Helper ──────────────────────────────────────────

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function _toNum(v: any): number | null {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') { const n = parseFloat(v); return isNaN(n) ? null : n; }
  return null;
}

function _lat(p: LocationPoint): number {
  const primary = _toNum(p.latitude);
  if (primary != null) return primary;
  return _toNum((p as any).lat) ?? 0;
}

function _lng(p: LocationPoint): number {
  const primary = _toNum(p.longitude);
  if (primary != null) return primary;
  return _toNum((p as any).lng) ?? 0;
}

// ─── Time Window Parser ────────────────────────────────────────

export function parseTimeSlotToWindow(timeSlot?: string | null): { start: number, end: number } | null {
  if (!timeSlot) return null;

  const parseMins = (t: string) => {
    const match = t.trim().match(/(\d+):(\d+)\s*(am|pm)?/i);
    if (!match) return null;
    let hours = parseInt(match[1]);
    const mins = parseInt(match[2]);
    const ampm = match[3]?.toLowerCase();
    
    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;
    
    return hours * 60 + mins;
  };

  const parts = timeSlot.split('-');
  if (parts.length === 2) {
    const startMins = parseMins(parts[0]);
    const endMins = parseMins(parts[1]);
    if (startMins !== null && endMins !== null) {
      return { start: startMins, end: endMins };
    }
  } else {
    // Handle exact time e.g., "10:30 AM"
    const exactMins = parseMins(timeSlot);
    if (exactMins !== null) {
      // Create a tight 10-minute window for exact times
      return { start: exactMins, end: exactMins + 10 };
    }
  }
  return null;
}

export function formatMinsToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = Math.floor(mins % 60);
  const ampm = h >= 12 && h < 24 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${m.toString().padStart(2, '0')} ${ampm}`;
}

// ─── Genetic Route Optimizer (TSP with fixed start & end) ───────

import { DistanceMatrixResult, fetchDistanceMatrix } from '../services/googleMapsService';
import appConfig from '../../geocoding_config.json';

export class GeneticRouteOptimizer {
  pickups: LocationPoint[];
  startLat?: number | null;
  startLng?: number | null;
  endLat?: number | null;
  endLng?: number | null;
  populationSize: number;
  generations: number;
  mutationRate: number;
  crossoverRate: number;
  tournamentSize: number;
  distanceMatrix?: DistanceMatrixResult | null;
  
  // Settings
  defaultSpeedKmh: number;
  serviceDurationMins: number;
  maxVehicleCapacityKg: number;
  trafficFactor: number;
  startTimeMins: number; // e.g., 9:00 AM = 9 * 60 = 540
  matrixIndices?: number[]; // Mapping from this.pickups[i] to distanceMatrix indices
  startMatrixIndex?: number;
  endMatrixIndex?: number;
  constructor(options: {
    pickups: LocationPoint[];
    startLat?: number | null;
    startLng?: number | null;
    endLat?: number | null;
    endLng?: number | null;
    populationSize?: number;
    generations?: number;
    mutationRate?: number;
    crossoverRate?: number;
    tournamentSize?: number;
    distanceMatrix?: DistanceMatrixResult | null;
    matrixIndices?: number[];
    startMatrixIndex?: number;
    endMatrixIndex?: number;
    startTimeMins?: number;
    maxVehicleCapacityKg?: number;
  }) {
    this.pickups = options.pickups;
    this.startLat = options.startLat;
    this.startLng = options.startLng;
    this.endLat = options.endLat;
    this.endLng = options.endLng;
    this.populationSize = options.populationSize ?? 100;
    this.generations = options.generations ?? 500;
    this.mutationRate = options.mutationRate ?? 0.15;
    this.crossoverRate = options.crossoverRate ?? 0.8;
    this.tournamentSize = options.tournamentSize ?? 5;
    this.distanceMatrix = options.distanceMatrix;
    this.matrixIndices = options.matrixIndices;
    this.startMatrixIndex = options.startMatrixIndex;
    this.endMatrixIndex = options.endMatrixIndex;
    
    // Load routing settings from config
    const routingConfig = (appConfig as any).routing || {};
    this.defaultSpeedKmh = routingConfig.defaultSpeedKmh || 30;
    this.serviceDurationMins = routingConfig.serviceDurationMins || 10;
    this.maxVehicleCapacityKg = options.maxVehicleCapacityKg ?? (routingConfig.maxVehicleCapacityKg || 500);
    this.trafficFactor = routingConfig.trafficFactor || 1.0;
    
    // Default start time: 9:00 AM
    this.startTimeMins = options.startTimeMins ?? 9 * 60;
  }

  optimize(): OptimizedRouteResult {
    const n = this.pickups.length;
    if (n === 0) return { order: [], totalDistanceKm: 0 };
    if (n <= 2) {
      const order = Array.from({ length: n }, (_, i) => i);
      return { order, totalDistanceKm: this._fitness(order, true).distance };
    }

    let population = this._initPopulation(n);
    let bestEver = [...population[0]];
    let bestFitnessResult = this._fitness(bestEver);
    let staleCount = 0;

    for (let gen = 0; gen < this.generations; gen++) {
      const fitnesses = population.map((r) => this._fitness(r));

      for (let i = 0; i < population.length; i++) {
        // We want to minimize the score
        if (fitnesses[i].score < bestFitnessResult.score) {
          bestFitnessResult = fitnesses[i];
          bestEver = [...population[i]];
          staleCount = 0;
        }
      }

      staleCount++;
      if (staleCount > 100) break;

      const nextGen: number[][] = [];
      nextGen.push([...bestEver]);

      while (nextGen.length < this.populationSize) {
        let p1 = this._tournamentSelect(population, fitnesses.map(f => f.score));
        let p2 = this._tournamentSelect(population, fitnesses.map(f => f.score));

        let child: number[];
        if (Math.random() < this.crossoverRate) {
          child = this._orderCrossover(p1, p2);
        } else {
          child = [...p1];
        }

        if (Math.random() < this.mutationRate) {
          this._mutate(child);
        }

        nextGen.push(child);
      }

      population = nextGen;
    }

    const etas = this._calculateETAs(bestEver);
    return { order: bestEver, totalDistanceKm: this._fitness(bestEver, true).distance, etas };
  }

  private _initPopulation(n: number): number[][] {
    const pop: number[][] = [];
    pop.push(this._nearestNeighborRoute(n));
    while (pop.length < this.populationSize) {
      const route = Array.from({ length: n }, (_, i) => i);
      this._shuffle(route);
      pop.push(route);
    }
    return pop;
  }

  private _nearestNeighborRoute(n: number): number[] {
    const visited = Array(n).fill(false);
    const route: number[] = [];

    if (this.startLat != null && this.startLng != null) {
      let bestDist = Infinity;
      let bestIdx = 0;
      for (let i = 0; i < n; i++) {
        const d = haversineKm(this.startLat, this.startLng, _lat(this.pickups[i]), _lng(this.pickups[i]));
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      visited[bestIdx] = true;
      route.push(bestIdx);
    } else {
      visited[0] = true;
      route.push(0);
    }

    while (route.length < n) {
      let bestDist = Infinity;
      let bestIdx = -1;
      for (let i = 0; i < n; i++) {
        if (visited[i]) continue;
        const d = this._pickupDist(route[route.length - 1], i).distance;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      visited[bestIdx] = true;
      route.push(bestIdx);
    }
    return route;
  }

  private _fitness(route: number[], ignorePenalties = false): { distance: number, score: number } {
    if (route.length === 0) return { distance: 0, score: 0 };
    
    let totalDist = 0;
    let penaltyScore = 0;
    let currentMins = this.startTimeMins;
    let currentWeight = 0;

    // Calculate start to first point
    if (this.startLat != null && this.startLng != null) {
      const firstIdx = route[0];
      const distData = this._getSegmentDist(this.startMatrixIndex, this.matrixIndices?.[firstIdx], {
        lat: this.startLat, lng: this.startLng
      }, this.pickups[firstIdx]);

      totalDist += distData.distance;
      currentMins += distData.duration;
    }

    // Evaluate each stop in the route
    for (let i = 0; i < route.length; i++) {
      const pointIdx = route[i];
      const point = this.pickups[pointIdx];
      
      // 1. Capacity Constraint
      const weight = _toNum(point.estimated_weight) || 0;
      currentWeight += weight;
      if (!ignorePenalties && currentWeight > this.maxVehicleCapacityKg) {
        // Heavy penalty for exceeding vehicle capacity
        penaltyScore += 1000 * (currentWeight - this.maxVehicleCapacityKg);
      }

      // 2. Time Window Constraint
      const timeWindow = parseTimeSlotToWindow(point.time_slot);
      if (timeWindow && !ignorePenalties) {
        if (currentMins < timeWindow.start) {
          // Arriving too early: small penalty, driver has to wait
          penaltyScore += (timeWindow.start - currentMins) * 0.5;
          currentMins = timeWindow.start; // Wait until window opens
        } else if (currentMins > timeWindow.end) {
          // Arriving too late: larger penalty
          penaltyScore += (currentMins - timeWindow.end) * 2.0;
        }
      }

      // Service time
      currentMins += this.serviceDurationMins;

      // Distance to next stop
      if (i < route.length - 1) {
        const nextIdx = route[i + 1];
        const travel = this._pickupDist(pointIdx, nextIdx);
        totalDist += travel.distance;
        currentMins += travel.duration;
      }
    }

    // Calculate end point distance
    if (this.endLat != null && this.endLng != null) {
      const lastIdx = route[route.length - 1];
      const distData = this._getSegmentDist(this.matrixIndices?.[lastIdx], this.endMatrixIndex, 
        this.pickups[lastIdx], { lat: this.endLat, lng: this.endLng });
        
      totalDist += distData.distance;
      currentMins += distData.duration;
    }

    const score = totalDist + penaltyScore;
    return { distance: totalDist, score };
  }

  private _calculateETAs(route: number[]): { arrivalMins: number, departureMins: number }[] {
    if (route.length === 0) return [];
    
    let currentMins = this.startTimeMins;
    const etas = [];

    if (this.startLat != null && this.startLng != null) {
      const firstIdx = route[0];
      const distData = this._getSegmentDist(this.startMatrixIndex, this.matrixIndices?.[firstIdx], {
        lat: this.startLat, lng: this.startLng
      }, this.pickups[firstIdx]);
      currentMins += distData.duration;
    }

    for (let i = 0; i < route.length; i++) {
      const pointIdx = route[i];
      const point = this.pickups[pointIdx];
      
      const timeWindow = parseTimeSlotToWindow(point.time_slot);
      if (timeWindow) {
        if (currentMins < timeWindow.start) {
          currentMins = timeWindow.start; // Wait until window opens
        }
      }

      const arrivalMins = currentMins;
      currentMins += this.serviceDurationMins;
      const departureMins = currentMins;
      
      etas.push({ arrivalMins, departureMins });

      if (i < route.length - 1) {
        const nextIdx = route[i + 1];
        const travel = this._pickupDist(pointIdx, nextIdx);
        currentMins += travel.duration;
      }
    }
    return etas;
  }

  private _pickupDist(i: number, j: number): { distance: number, duration: number } {
    return this._getSegmentDist(this.matrixIndices?.[i], this.matrixIndices?.[j], this.pickups[i], this.pickups[j]);
  }

  private _getSegmentDist(mIdx1: number | undefined, mIdx2: number | undefined, p1: any, p2: any): { distance: number, duration: number } {
    if (this.distanceMatrix && mIdx1 !== undefined && mIdx2 !== undefined && 
        this.distanceMatrix.distances[mIdx1] && this.distanceMatrix.distances[mIdx1][mIdx2] !== undefined) {
      return {
        distance: this.distanceMatrix.distances[mIdx1][mIdx2],
        duration: this.distanceMatrix.durations[mIdx1][mIdx2]
      };
    }
    
    // Fallback to haversine if matrix is unavailable
    const distance = haversineKm(_lat(p1), _lng(p1), _lat(p2), _lng(p2));
    const duration = (distance / this.defaultSpeedKmh) * 60 * this.trafficFactor;
    return { distance, duration };
  }

  private _tournamentSelect(pop: number[][], scores: number[]): number[] {
    let bestIdx = Math.floor(Math.random() * pop.length);
    let bestScore = scores[bestIdx];
    for (let i = 1; i < this.tournamentSize; i++) {
      const idx = Math.floor(Math.random() * pop.length);
      if (scores[idx] < bestScore) {
        bestScore = scores[idx];
        bestIdx = idx;
      }
    }
    return [...pop[bestIdx]];
  }

  private _orderCrossover(p1: number[], p2: number[]): number[] {
    const n = p1.length;
    let start = Math.floor(Math.random() * n);
    let end = Math.floor(Math.random() * n);
    if (start > end) {
      [start, end] = [end, start];
    }
    const child = Array(n).fill(-1);
    const used = new Set<number>();

    for (let i = start; i <= end; i++) {
      child[i] = p1[i];
      used.add(p1[i]);
    }

    let pos = (end + 1) % n;
    for (let i = 0; i < n; i++) {
      const gene = p2[(end + 1 + i) % n];
      if (!used.has(gene)) {
        child[pos] = gene;
        pos = (pos + 1) % n;
      }
    }
    return child;
  }

  private _mutate(route: number[]): void {
    const n = route.length;
    const type = Math.floor(Math.random() * 3);
    if (type === 0) {
      const i = Math.floor(Math.random() * n);
      let j = Math.floor(Math.random() * n);
      while (j === i) j = Math.floor(Math.random() * n);
      [route[i], route[j]] = [route[j], route[i]];
    } else if (type === 1) {
      let i = Math.floor(Math.random() * n);
      let j = Math.floor(Math.random() * n);
      if (i > j) [i, j] = [j, i];
      while (i < j) {
        [route[i], route[j]] = [route[j], route[i]];
        i++;
        j--;
      }
    } else if (type === 2) {
      const i = Math.floor(Math.random() * n);
      const gene = route.splice(i, 1)[0];
      const j = Math.floor(Math.random() * (route.length + 1));
      route.splice(j, 0, gene);
    }
  }

  private _shuffle(array: any[]) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }
}

// ─── Multi-Route VRP Planner ──────────────────────────────────────

export class MultiRouteVRPPlanner {
  pickups: LocationPoint[];
  drivers: LocationPoint[];
  recyclingCenters: LocationPoint[];
  maxRouteDistanceKm: number;
  
  // Settings
  defaultSpeedKmh: number;
  serviceDurationMins: number;
  defaultVehicleCapacityKg: number;
  maxShiftDurationMins: number;
  distanceMatrix?: DistanceMatrixResult | null;

  constructor(options: {
    pickups: LocationPoint[];
    drivers: LocationPoint[];
    recyclingCenters?: LocationPoint[];
    maxRouteDistanceKm?: number;
  }) {
    this.pickups = options.pickups;
    this.drivers = options.drivers;
    this.recyclingCenters = options.recyclingCenters ?? kRecyclingCenters;
    this.maxRouteDistanceKm = options.maxRouteDistanceKm ?? 40.0;
    
    const routingConfig = (appConfig as any).routing || {};
    this.defaultSpeedKmh = routingConfig.defaultSpeedKmh || 30;
    this.serviceDurationMins = routingConfig.serviceDurationMins || 10;
    this.defaultVehicleCapacityKg = routingConfig.maxVehicleCapacityKg || 500;
    this.maxShiftDurationMins = 480; // 8 hours default max shift
  }

  private _getDriverCapacities(): number[] {
    return this.drivers.map((d) => _toNum(d.vehicle_capacity_kg) ?? this.defaultVehicleCapacityKg);
  }

  private _getTotalWeight(points: LocationPoint[]): number {
    return points.reduce((sum, p) => sum + (_toNum(p.estimated_weight) || 0), 0);
  }

  private _estimateAdditionalDrivers(shortfallKg: number, capacities: number[]): number {
    if (shortfallKg <= 0) return 0;
    const validCaps = capacities.filter((c) => c > 0);
    const avgCap = validCaps.length > 0
      ? validCaps.reduce((sum, c) => sum + c, 0) / validCaps.length
      : this.defaultVehicleCapacityKg;
    const denom = avgCap > 0 ? avgCap : this.defaultVehicleCapacityKg;
    return Math.ceil(shortfallKg / denom);
  }

  private _splitOverweightPickups(pickups: LocationPoint[], maxCapacity: number): {
    planPickups: LocationPoint[];
    overweightPickups: LocationPoint[];
  } {
    const planPickups: LocationPoint[] = [];
    const overweightPickups: LocationPoint[] = [];

    for (const p of pickups) {
      const w = _toNum(p.estimated_weight) || 0;
      if (maxCapacity > 0 && w > maxCapacity) {
        overweightPickups.push(p);
      } else {
        planPickups.push(p);
      }
    }

    return { planPickups, overweightPickups };
  }

  // Gets a consolidated list of all points (drivers, pickups, centers)
  private _getAllPoints(): LocationPoint[] {
    return [...this.drivers, ...this.pickups, ...this.recyclingCenters];
  }

  // Maps an original LocationPoint to its index in the distance matrix
  private _getMatrixIndex(point: LocationPoint): number {
    const allPts = this._getAllPoints();
    return allPts.findIndex(p => p.latitude === point.latitude && p.longitude === point.longitude);
  }

  // Generalized distance function
  private _getDistance(p1: LocationPoint, p2: LocationPoint): number {
    if (this.distanceMatrix) {
      const idx1 = this._getMatrixIndex(p1);
      const idx2 = this._getMatrixIndex(p2);
      if (idx1 !== -1 && idx2 !== -1 && this.distanceMatrix.distances[idx1][idx2] !== undefined) {
        return this.distanceMatrix.distances[idx1][idx2];
      }
    }
    return haversineKm(_lat(p1), _lng(p1), _lat(p2), _lng(p2));
  }

  private _getDurationMins(p1: LocationPoint, p2: LocationPoint): number {
    if (this.distanceMatrix) {
      const idx1 = this._getMatrixIndex(p1);
      const idx2 = this._getMatrixIndex(p2);
      if (idx1 !== -1 && idx2 !== -1 && this.distanceMatrix.durations[idx1][idx2] !== undefined) {
        return this.distanceMatrix.durations[idx1][idx2];
      }
    }
    const dist = haversineKm(_lat(p1), _lng(p1), _lat(p2), _lng(p2));
    return (dist / this.defaultSpeedKmh) * 60;
  }

  async planAsync(): Promise<VRPPlanResult> {
    if (this.pickups.length === 0) {
      return { routes: [], unassignedPickups: [], totalDrivers: 0, totalDistanceKm: 0, totalPickups: 0 };
    }
    
    // Attempt to fetch the global distance matrix
    const allPoints = this._getAllPoints();
    // Only fetch if < 100 points to avoid enormous requests and billing, 
    // though chunking handles 25x25 limits, 100x100 is 10k elements.
    if (allPoints.length <= 100) {
       this.distanceMatrix = await fetchDistanceMatrix(allPoints.map(p => ({ latitude: _lat(p), longitude: _lng(p) })));
    } else {
       console.warn("Too many points for Distance Matrix, falling back to haversine.");
    }
    
    // Now run the standard synchronous plan
    return this.plan();
  }

  plan(): VRPPlanResult {
    if (this.pickups.length === 0) {
      return { routes: [], unassignedPickups: [], totalDrivers: 0, totalDistanceKm: 0, totalPickups: 0 };
    }

    const capacities = this._getDriverCapacities().sort((a, b) => b - a);
    const maxDriverCapacity = capacities[0] ?? this.defaultVehicleCapacityKg;
    const { planPickups, overweightPickups } = this._splitOverweightPickups(this.pickups, maxDriverCapacity);

    if (planPickups.length === 0) {
      return {
        routes: [],
        unassignedPickups: overweightPickups,
        totalDrivers: 0,
        totalDistanceKm: 0,
        totalPickups: 0,
        capacityShortfallKg: overweightPickups.length > 0 ? this._getTotalWeight(overweightPickups) : undefined,
      };
    }

    const totalWeight = this._getTotalWeight(planPickups);
    const totalCapacity = capacities.reduce((sum, c) => sum + c, 0);
    const capacityShortfallKg = Math.max(0, totalWeight - totalCapacity);
    const recommendedAdditionalDrivers = this._estimateAdditionalDrivers(capacityShortfallKg, capacities);

    const bestK = this._determineBestK(planPickups);
    const { clusters, unassignedIndices } = this._kMeansClusters(planPickups, bestK, capacities);
    const unassignedPickups: LocationPoint[] = [
      ...overweightPickups,
      ...unassignedIndices.map((i) => planPickups[i])
    ];

    const usedDrivers = new Set<string>();
    const routes: PlannedRoute[] = [];

    // Sort clusters by weight descending so we assign highest capacity drivers to heaviest clusters
    const sortedClusters = clusters.map(clusterIndices => {
      const clusterPickups = clusterIndices.map(i => planPickups[i]);
      const weight = clusterPickups.reduce((sum, p) => sum + (_toNum(p.estimated_weight) || 0), 0);
      return { clusterPickups, weight };
    }).sort((a, b) => b.weight - a.weight);

    for (const { clusterPickups, weight } of sortedClusters) {
      if (clusterPickups.length === 0) continue;

      // Find nearest driver that can handle the weight if possible
      let driver = this._findNearestDriver(clusterPickups, usedDrivers, weight);
      if (!driver) {
        unassignedPickups.push(...clusterPickups);
        continue;
      }
      
      usedDrivers.add(driver.user_id as string);

      const driverLat = _toNum(driver.latitude);
      const driverLng = _toNum(driver.longitude);
      const center = this._findNearestCenter(clusterPickups);

      const optimizer = new GeneticRouteOptimizer({
        pickups: clusterPickups,
        startLat: driverLat,
        startLng: driverLng,
        endLat: _toNum(center.latitude),
        endLng: _toNum(center.longitude),
        maxVehicleCapacityKg: _toNum(driver.vehicle_capacity_kg) ?? this.defaultVehicleCapacityKg,
        distanceMatrix: this.distanceMatrix,
        matrixIndices: clusterPickups.map(p => this._getMatrixIndex(p)),
        startMatrixIndex: this._getMatrixIndex(driver),
        endMatrixIndex: this._getMatrixIndex(center)
      });

      const result = optimizer.optimize();
      
      const orderedPickups = result.order.map((idx, i) => {
        const p = { ...clusterPickups[idx] };
        if (result.etas && result.etas[i]) {
          p.eta_arrival_mins = result.etas[i].arrivalMins;
          p.eta_departure_mins = result.etas[i].departureMins;
          p.eta_formatted = formatMinsToTime(result.etas[i].arrivalMins);
        }
        return p;
      });

      routes.push({
        driver,
        pickups: orderedPickups,
        recyclingCenter: center,
        totalDistanceKm: result.totalDistanceKm,
      });
    }

    const totalDrivers = routes.length;
    const totalDistanceKm = routes.reduce((sum, r) => sum + r.totalDistanceKm, 0);
    const totalPickups = routes.reduce((sum, r) => sum + r.pickups.length, 0);

    return {
      routes,
      unassignedPickups,
      totalDrivers,
      totalDistanceKm,
      totalPickups,
      capacityShortfallKg: capacityShortfallKg || undefined,
      recommendedAdditionalDrivers: recommendedAdditionalDrivers || undefined,
    };
  }

  private _determineBestK(pickups: LocationPoint[]): number {
    const maxK = Math.max(1, Math.min(this.drivers.length, pickups.length));
    const totalWeight = this._getTotalWeight(pickups);

    // Sort available driver capacities descending
    const capacities = this.drivers
      .map(d => _toNum(d.vehicle_capacity_kg) ?? this.defaultVehicleCapacityKg)
      .sort((a, b) => b - a);

    for (let k = 1; k <= maxK; k++) {
      const currentCaps = capacities.slice(0, k);
      const totalCapacity = currentCaps.reduce((sum, c) => sum + c, 0);
      if (totalCapacity < totalWeight) continue;

      const { unassignedIndices } = this._kMeansClusters(pickups, k, currentCaps);
      if (unassignedIndices.length === 0) return k;
    }

    return maxK;
  }

  private _estimateClusterDistance(pts: LocationPoint[]): number {
    if (pts.length <= 1) return 0;
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      total += this._getDistance(pts[i], pts[i + 1]);
    }
    return total;
  }

  private _kMeansClusters(pickups: LocationPoint[], k: number, capacities?: number[]): { clusters: number[][]; unassignedIndices: number[] } {
    const n = pickups.length;
    if (k >= n) return { clusters: Array.from({ length: n }, (_, i) => [i]), unassignedIndices: [] };

    // Pre-parse properties for spatio-temporal clustering
    const pts = pickups.map(p => {
      const window = parseTimeSlotToWindow(p.time_slot) || { start: 540, end: 1020 }; // Default 9am-5pm
      return { lat: _lat(p), lng: _lng(p), start: window.start, end: window.end, weight: _toNum(p.estimated_weight) || 0 };
    });

    const TIME_PENALTY_KM_PER_HOUR = 15.0; // 1 hr mismatch = 15km penalty distance

    const stDist = (p1: any, p2: any) => {
      const geoDist = this._getDistance(p1, p2);
      let timeGapMins = 0;
      if (p1.end < p2.start) timeGapMins = p2.start - p1.end;
      else if (p2.end < p1.start) timeGapMins = p1.start - p2.end;
      
      const timePenalty = (timeGapMins / 60) * TIME_PENALTY_KM_PER_HOUR;
      return geoDist + timePenalty;
    };

    const centroids: any[] = [];
    const firstIdx = Math.floor(Math.random() * n);
    centroids.push({ ...pts[firstIdx] });

    while (centroids.length < k) {
      const dists = Array.from({ length: n }, (_, i) => {
        let minD = Infinity;
        for (const c of centroids) {
          const d = stDist(pts[i], c);
          if (d < minD) minD = d;
        }
        return minD * minD;
      });

      const totalDist = dists.reduce((a, b) => a + b, 0);
      let r = Math.random() * totalDist;
      
      let added = false;
      for (let i = 0; i < n; i++) {
        r -= dists[i];
        if (r <= 0) {
          centroids.push({ ...pts[i] });
          added = true;
          break;
        }
      }
      if (!added) {
         const rescueIdx = Math.floor(Math.random() * n);
         centroids.push({ ...pts[rescueIdx] });
      }
    }

    let assignments = Array(n).fill(0);
    let unassignedIndices: number[] = [];

    // Sort pickups by weight descending for better packing in capacitated k-means
    const sortedIndices = Array.from({ length: n }, (_, i) => i)
      .sort((a, b) => pts[b].weight - pts[a].weight);

    for (let iter = 0; iter < 50; iter++) {
      let currentClusterWeights = Array(k).fill(0);
      assignments = Array(n).fill(-1);
      unassignedIndices = [];

      for (const i of sortedIndices) {
        const ptWeight = pts[i].weight;
        let bestD = Infinity;
        let bestC = -1;
        
        for (let c = 0; c < k; c++) {
          const d = stDist(pts[i], centroids[c]);
          const cap = capacities ? (capacities[c] || this.defaultVehicleCapacityKg) : Infinity;
          
          if (currentClusterWeights[c] + ptWeight <= cap && d < bestD) {
            bestD = d;
            bestC = c;
          }
        }
        
        // If no cluster can fit this pickup (all full), mark unassigned when enforcing capacity
        if (bestC === -1) {
          if (capacities) {
            if (!unassignedIndices.includes(i)) unassignedIndices.push(i);
            continue;
          }
          for (let c = 0; c < k; c++) {
            const d = stDist(pts[i], centroids[c]);
            if (d < bestD) {
              bestD = d;
              bestC = c;
            }
          }
        }

        if (bestC === -1) {
          if (!unassignedIndices.includes(i)) unassignedIndices.push(i);
          continue;
        }

        assignments[i] = bestC;
        currentClusterWeights[bestC] += ptWeight;
      }

      const newCentroids = Array.from({ length: k }, () => ({ lat: 0, lng: 0, start: 0, end: 0, count: 0 }));
      for (let i = 0; i < n; i++) {
        const c = assignments[i];
        if (c === -1) continue;
        newCentroids[c].lat += pts[i].lat;
        newCentroids[c].lng += pts[i].lng;
        newCentroids[c].start += pts[i].start;
        newCentroids[c].end += pts[i].end;
        newCentroids[c].count++;
      }

      let converged = true;
      for (let c = 0; c < k; c++) {
        if (newCentroids[c].count === 0) continue;
        const newLat = newCentroids[c].lat / newCentroids[c].count;
        const newLng = newCentroids[c].lng / newCentroids[c].count;
        const newStart = newCentroids[c].start / newCentroids[c].count;
        const newEnd = newCentroids[c].end / newCentroids[c].count;
        
        if (Math.abs(centroids[c].lat - newLat) > 0.0001 || Math.abs(centroids[c].lng - newLng) > 0.0001) {
          converged = false;
        }
        centroids[c] = { lat: newLat, lng: newLng, start: newStart, end: newEnd };
      }
      if (converged) break;
    }

    const clusters: number[][] = Array.from({ length: k }, () => []);
    for (let i = 0; i < n; i++) {
      const c = assignments[i];
      if (c === -1) continue;
      clusters[c].push(i);
    }
    return { clusters, unassignedIndices };
  }

  private _findNearestDriver(cluster: LocationPoint[], used: Set<string>, minCapacity?: number): LocationPoint | null {
    if (cluster.length === 0) return null;

    let centLat = 0, centLng = 0;
    for (const p of cluster) {
      centLat += _lat(p);
      centLng += _lng(p);
    }
    centLat /= cluster.length;
    centLng /= cluster.length;

    let best: LocationPoint | null = null;
    let bestD = Infinity;

    for (const d of this.drivers) {
      if (d.user_id && used.has(d.user_id as string)) continue;
      
      if (minCapacity !== undefined) {
        const dCapacity = _toNum(d.vehicle_capacity_kg) ?? this.defaultVehicleCapacityKg;
        if (dCapacity < minCapacity) continue;
      }

      const dLat = _toNum(d.latitude);
      const dLng = _toNum(d.longitude);
      
      if (dLat == null || dLng == null) continue;
      
      const dist = this._getDistance({latitude: centLat, longitude: centLng}, d);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }

    if (!best) {
      for (const d of this.drivers) {
        if (d.user_id && !used.has(d.user_id as string)) {
          if (minCapacity !== undefined) {
            const dCapacity = _toNum(d.vehicle_capacity_kg) ?? this.defaultVehicleCapacityKg;
            if (dCapacity >= minCapacity) return d;
          } else {
            return d;
          }
        }
      }
    }
    
    return best;
  }

  private _findNearestCenter(cluster: LocationPoint[]): LocationPoint {
    let centLat = 0, centLng = 0;
    for (const p of cluster) {
      centLat += _lat(p);
      centLng += _lng(p);
    }
    centLat /= cluster.length;
    centLng /= cluster.length;

    let best = this.recyclingCenters[0];
    let bestD = Infinity;

    for (const c of this.recyclingCenters) {
      const d = this._getDistance({latitude: centLat, longitude: centLng}, c);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }
}
