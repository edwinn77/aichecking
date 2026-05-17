/**
 * 2R Route Optimizer — Functional Demo Script
 * ============================================
 * Uses the same VRP + Genetic Algorithm logic as routeOptimizer.ts,
 * and plots routes using real road geometry from OSRM.
 *
 * Usage:
 *   node scripts/route_demo.js
 *   node scripts/route_demo.js --pickups 20 --drivers 3
 *   node scripts/route_demo.js --pickups 20 --cluster driver
 *   node scripts/route_demo.js --pickups 20 --cluster kmeans
 */

const fs = require('fs');
const path = require('path');

// ─── Parse CLI Args ──────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const getArgValue = (flag) => {
  const idx = args.indexOf(flag);
  if (idx === -1) return null;
  const raw = parseInt(args[idx + 1], 10);
  return Number.isNaN(raw) ? null : raw;
};
const getArgString = (flag, defaultVal) => {
  const idx = args.indexOf(flag);
  if (idx === -1) return defaultVal;
  return args[idx + 1] || defaultVal;
};
const NUM_PICKUPS = getArgValue('--pickups') ?? 15;
const DRIVERS_ARG = getArgValue('--drivers');
const CLUSTER_MODE = String(getArgString('--cluster', 'driver')).toLowerCase();

// ─── Load routing config (match app logic) ───────────────────────────────────
const configPath = path.join(__dirname, '../geocoding_config.json');
const appConfig = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
const routingConfig = appConfig.routing || {};

const DEFAULT_SPEED_KMH = routingConfig.defaultSpeedKmh || 30;
const SERVICE_DURATION_MINS = routingConfig.serviceDurationMins || 10;
const DEFAULT_CAPACITY_KG = routingConfig.maxVehicleCapacityKg || 500;
const TRAFFIC_FACTOR = routingConfig.trafficFactor || 1.0;
const USE_MATRIX = routingConfig.useGoogleMaps ?? false;

// ─── Penang bounding box for random point generation ─────────────────────────
const PENANG_BOUNDS = {
  minLat: 5.25, maxLat: 5.48,
  minLng: 100.18, maxLng: 100.47
};

const LAND_ZONES = [
  { minLat: 5.24, maxLat: 5.43, minLng: 100.18, maxLng: 100.33 },
  { minLat: 5.30, maxLat: 5.48, minLng: 100.33, maxLng: 100.47 }
];
const MAX_LAND_ATTEMPTS = 50;

const RECYCLING_CENTERS = [
  { name: 'Penang Green Recycling Hub', latitude: 5.4141, longitude: 100.3288 },
  { name: 'Bayan Lepas Recycling Center', latitude: 5.2975, longitude: 100.2536 },
  { name: 'Butterworth Recycling Depot', latitude: 5.3990, longitude: 100.3637 }
];

const DRIVER_NAMES = ['Ahmad Faris', 'Lee Wei Hong', 'Siti Nabilah', 'Ravi Kumar', 'Lim Beng Chuan'];
const TIME_SLOTS = [
  '9:00 AM - 12:00 PM',
  '12:00 PM - 3:00 PM',
  '3:00 PM - 6:00 PM'
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function haversineKm(lat1, lon1, lat2, lon2) {
  const r = 6371.0;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function _toNum(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const n = parseFloat(v);
    return isNaN(n) ? null : n;
  }
  return null;
}

function _lat(p) {
  const primary = _toNum(p.latitude);
  if (primary != null) return primary;
  return _toNum(p.lat) ?? 0;
}

function _lng(p) {
  const primary = _toNum(p.longitude);
  if (primary != null) return primary;
  return _toNum(p.lng) ?? 0;
}

function parseTimeSlotToWindow(timeSlot) {
  if (!timeSlot) return null;

  const parseMins = (t) => {
    const match = t.trim().match(/(\d+):(\d+)\s*(am|pm)?/i);
    if (!match) return null;
    let hours = parseInt(match[1], 10);
    const mins = parseInt(match[2], 10);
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
    const exactMins = parseMins(timeSlot);
    if (exactMins !== null) {
      return { start: exactMins, end: exactMins + 10 };
    }
  }
  return null;
}

function formatMinsToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = Math.floor(mins % 60);
  const ampm = h >= 12 && h < 24 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return displayH + ':' + String(m).padStart(2, '0') + ' ' + ampm;
}

async function snapToRoad(point) {
  const url = `http://router.project-osrm.org/nearest/v1/driving/${point.longitude},${point.latitude}?number=1`;
  try {
    const response = await fetch(url);
    const data = await response.json();
    if (data.code !== 'Ok' || !data.waypoints?.length) return null;
    const [lng, lat] = data.waypoints[0].location;
    return { latitude: lat, longitude: lng };
  } catch (e) {
    return null;
  }
}

// ─── OSRM Distance Matrix (mirrors googleMapsService.ts) ─────────────────────
async function fetchDistanceMatrix(points) {
  if (!USE_MATRIX) return null;
  if (points.length < 2) {
    return { distances: [[0]], durations: [[0]] };
  }

  try {
    const MAX_ELEMENTS = 25;
    const n = points.length;
    const distances = Array(n).fill(0).map(() => Array(n).fill(Infinity));
    const durations = Array(n).fill(0).map(() => Array(n).fill(Infinity));

    for (let i = 0; i < n; i += MAX_ELEMENTS) {
      for (let j = 0; j < n; j += MAX_ELEMENTS) {
        const originsChunk = points.slice(i, i + MAX_ELEMENTS);
        const destsChunk = points.slice(j, j + MAX_ELEMENTS);

        const allChunkPoints = [...originsChunk, ...destsChunk];
        const coordsStr = allChunkPoints.map(p => `${p.longitude},${p.latitude}`).join(';');
        const sourcesStr = originsChunk.map((_, idx) => idx).join(';');
        const destsStr = destsChunk.map((_, idx) => idx + originsChunk.length).join(';');
        const url = `http://router.project-osrm.org/table/v1/driving/${coordsStr}?sources=${sourcesStr}&destinations=${destsStr}&annotations=distance,duration`;

        const response = await fetch(url);
        const data = await response.json();
        if (data.code !== 'Ok') return null;

        for (let r = 0; r < originsChunk.length; r++) {
          for (let c = 0; c < destsChunk.length; c++) {
            distances[i + r][j + c] = data.distances[r][c] / 1000.0; // km
            durations[i + r][j + c] = data.durations[r][c] / 60.0; // mins
          }
        }
      }
    }

    return { distances, durations };
  } catch (e) {
    return null;
  }
}

// ─── OSRM Route Geometry for Real Road Plotting ─────────────────────────────
async function fetchRouteGeometry(points) {
  if (!points || points.length < 2) return points.map(p => [p.lat, p.lng]);
  if (points.length > 100) return points.map(p => [p.lat, p.lng]);

  const coordsStr = points.map(p => `${p.lng},${p.lat}`).join(';');
  const url = `http://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`;
  try {
    const response = await fetch(url);
    const data = await response.json();
    if (data.code !== 'Ok' || !data.routes?.length) return points.map(p => [p.lat, p.lng]);
    return data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
  } catch (e) {
    return points.map(p => [p.lat, p.lng]);
  }
}

function randomPoint() {
  return {
    latitude: PENANG_BOUNDS.minLat + Math.random() * (PENANG_BOUNDS.maxLat - PENANG_BOUNDS.minLat),
    longitude: PENANG_BOUNDS.minLng + Math.random() * (PENANG_BOUNDS.maxLng - PENANG_BOUNDS.minLng)
  };
}

function isLikelyLand(lat, lng) {
  return LAND_ZONES.some(zone =>
    lat >= zone.minLat && lat <= zone.maxLat && lng >= zone.minLng && lng <= zone.maxLng
  );
}

async function randomLandPoint() {
  for (let i = 0; i < MAX_LAND_ATTEMPTS; i++) {
    const pt = randomPoint();
    if (!isLikelyLand(pt.latitude, pt.longitude)) continue;
    const snapped = await snapToRoad(pt);
    if (snapped) return snapped;
  }
  return randomPoint();
}

async function randomDriverStart(index) {
  const p = await randomLandPoint();
  const capacity = DEFAULT_CAPACITY_KG;
  return {
    ...p,
    user_id: `driver-${index + 1}`,
    name: DRIVER_NAMES[index % DRIVER_NAMES.length],
    vehicle_capacity_kg: Math.round(capacity)
  };
}

async function randomPickup(index) {
  const weight = Math.round(5 + Math.random() * 80);
  const point = await randomLandPoint();
  return {
    ...point,
    label: `Pickup #${index + 1}`,
    estimated_weight: weight,
    time_slot: TIME_SLOTS[Math.floor(Math.random() * TIME_SLOTS.length)]
  };
}

async function buildDrivers(count, totalWeightKg) {
  const drivers = await Promise.all(Array.from({ length: count }, (_, i) => randomDriverStart(i)));
  const totalCapacity = drivers.reduce((sum, d) => sum + (_toNum(d.vehicle_capacity_kg) || 0), 0);
  if (drivers.length > 0 && totalWeightKg > totalCapacity) {
    drivers[drivers.length - 1].vehicle_capacity_kg += Math.ceil(totalWeightKg - totalCapacity);
  }
  return drivers;
}

// ─── Genetic Route Optimizer (mirrors routeOptimizer.ts) ─────────────────────
class GeneticRouteOptimizer {
  constructor(options) {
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
    this.defaultSpeedKmh = DEFAULT_SPEED_KMH;
    this.serviceDurationMins = SERVICE_DURATION_MINS;
    this.maxVehicleCapacityKg = options.maxVehicleCapacityKg ?? DEFAULT_CAPACITY_KG;
    this.trafficFactor = TRAFFIC_FACTOR;
    this.startTimeMins = options.startTimeMins ?? 9 * 60;
  }

  optimize() {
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
        if (fitnesses[i].score < bestFitnessResult.score) {
          bestFitnessResult = fitnesses[i];
          bestEver = [...population[i]];
          staleCount = 0;
        }
      }

      staleCount++;
      if (staleCount > 100) break;

      const nextGen = [];
      nextGen.push([...bestEver]);

      while (nextGen.length < this.populationSize) {
        const p1 = this._tournamentSelect(population, fitnesses.map(f => f.score));
        const p2 = this._tournamentSelect(population, fitnesses.map(f => f.score));

        let child;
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

  _initPopulation(n) {
    const pop = [];
    pop.push(this._nearestNeighborRoute(n));
    while (pop.length < this.populationSize) {
      const route = Array.from({ length: n }, (_, i) => i);
      this._shuffle(route);
      pop.push(route);
    }
    return pop;
  }

  _nearestNeighborRoute(n) {
    const visited = Array(n).fill(false);
    const route = [];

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

  _fitness(route, ignorePenalties = false) {
    if (route.length === 0) return { distance: 0, score: 0 };

    let totalDist = 0;
    let penaltyScore = 0;
    let currentMins = this.startTimeMins;
    let currentWeight = 0;

    if (this.startLat != null && this.startLng != null) {
      const firstIdx = route[0];
      const distData = this._getSegmentDist(this.startMatrixIndex, this.matrixIndices?.[firstIdx], {
        lat: this.startLat, lng: this.startLng
      }, this.pickups[firstIdx]);

      totalDist += distData.distance;
      currentMins += distData.duration;
    }

    for (let i = 0; i < route.length; i++) {
      const pointIdx = route[i];
      const point = this.pickups[pointIdx];

      const weight = _toNum(point.estimated_weight) || 0;
      currentWeight += weight;
      if (!ignorePenalties && currentWeight > this.maxVehicleCapacityKg) {
        penaltyScore += 1000 * (currentWeight - this.maxVehicleCapacityKg);
      }

      const timeWindow = parseTimeSlotToWindow(point.time_slot);
      if (timeWindow && !ignorePenalties) {
        if (currentMins < timeWindow.start) {
          penaltyScore += (timeWindow.start - currentMins) * 0.5;
          currentMins = timeWindow.start;
        } else if (currentMins > timeWindow.end) {
          penaltyScore += (currentMins - timeWindow.end) * 2.0;
        }
      }

      currentMins += this.serviceDurationMins;

      if (i < route.length - 1) {
        const nextIdx = route[i + 1];
        const travel = this._pickupDist(pointIdx, nextIdx);
        totalDist += travel.distance;
        currentMins += travel.duration;
      }
    }

    if (this.endLat != null && this.endLng != null) {
      const lastIdx = route[route.length - 1];
      const distData = this._getSegmentDist(this.matrixIndices?.[lastIdx], this.endMatrixIndex,
        this.pickups[lastIdx], { lat: this.endLat, lng: this.endLng });

      totalDist += distData.distance;
      currentMins += distData.duration;
    }

    return { distance: totalDist, score: totalDist + penaltyScore };
  }

  _calculateETAs(route) {
    if (route.length === 0) return [];

    let currentMins = this.startTimeMins;
    const etas = [];

    if (this.startLat != null && this.startLng != null) {
      const firstIdx = route[0];
      const distData = this._getSegmentDist(this.startMatrixIndex, this.matrixIndices?.[firstIdx],
        { lat: this.startLat, lng: this.startLng }, this.pickups[firstIdx]);
      currentMins += distData.duration;
    }

    for (let i = 0; i < route.length; i++) {
      const pointIdx = route[i];
      const point = this.pickups[pointIdx];

      const timeWindow = parseTimeSlotToWindow(point.time_slot);
      if (timeWindow && currentMins < timeWindow.start) {
        currentMins = timeWindow.start;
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

  _pickupDist(i, j) {
    return this._getSegmentDist(this.matrixIndices?.[i], this.matrixIndices?.[j], this.pickups[i], this.pickups[j]);
  }

  _getSegmentDist(mIdx1, mIdx2, p1, p2) {
    if (this.distanceMatrix && mIdx1 !== undefined && mIdx2 !== undefined &&
        this.distanceMatrix.distances[mIdx1] && this.distanceMatrix.distances[mIdx1][mIdx2] !== undefined) {
      return {
        distance: this.distanceMatrix.distances[mIdx1][mIdx2],
        duration: this.distanceMatrix.durations[mIdx1][mIdx2]
      };
    }

    const distance = haversineKm(_lat(p1), _lng(p1), _lat(p2), _lng(p2));
    const duration = (distance / this.defaultSpeedKmh) * 60 * this.trafficFactor;
    return { distance, duration };
  }

  _tournamentSelect(pop, scores) {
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

  _orderCrossover(p1, p2) {
    const n = p1.length;
    let start = Math.floor(Math.random() * n);
    let end = Math.floor(Math.random() * n);
    if (start > end) [start, end] = [end, start];
    const child = Array(n).fill(-1);
    const used = new Set();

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

  _mutate(route) {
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

  _shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }
}

// ─── Multi-Route VRP Planner (mirrors routeOptimizer.ts) ─────────────────────
class MultiRouteVRPPlanner {
  constructor(options) {
    this.pickups = options.pickups;
    this.drivers = options.drivers;
    this.recyclingCenters = options.recyclingCenters ?? RECYCLING_CENTERS;
    this.maxRouteDistanceKm = options.maxRouteDistanceKm ?? 40.0;
    this.defaultSpeedKmh = DEFAULT_SPEED_KMH;
    this.serviceDurationMins = SERVICE_DURATION_MINS;
    this.defaultVehicleCapacityKg = DEFAULT_CAPACITY_KG;
    this.maxShiftDurationMins = 480;
    this.distanceMatrix = null;
  }

  async planAsyncWithDetails() {
    if (this.pickups.length === 0) {
      return { routes: [], unassignedPickups: [], totalDrivers: 0, totalDistanceKm: 0, totalPickups: 0, routeDetails: [] };
    }

    const allPoints = this._getAllPoints();
    if (allPoints.length <= 100) {
      this.distanceMatrix = await fetchDistanceMatrix(allPoints.map(p => ({ latitude: _lat(p), longitude: _lng(p) })));
    }

    return this.planWithDetails();
  }

  _getDriverCapacities() {
    return this.drivers.map(d => _toNum(d.vehicle_capacity_kg) ?? this.defaultVehicleCapacityKg);
  }

  _getTotalWeight(points) {
    return points.reduce((sum, p) => sum + (_toNum(p.estimated_weight) || 0), 0);
  }

  _estimateAdditionalDrivers(shortfallKg, capacities) {
    if (shortfallKg <= 0) return 0;
    const validCaps = capacities.filter(c => c > 0);
    const avgCap = validCaps.length > 0
      ? validCaps.reduce((sum, c) => sum + c, 0) / validCaps.length
      : this.defaultVehicleCapacityKg;
    const denom = avgCap > 0 ? avgCap : this.defaultVehicleCapacityKg;
    return Math.ceil(shortfallKg / denom);
  }

  _splitOverweightPickups(pickups, maxCapacity) {
    const planPickups = [];
    const overweightPickups = [];

    for (const p of pickups) {
      const w = _toNum(p.estimated_weight) || 0;
      if (maxCapacity > 0 && w > maxCapacity) overweightPickups.push(p);
      else planPickups.push(p);
    }
    return { planPickups, overweightPickups };
  }

  _getAllPoints() {
    return [...this.drivers, ...this.pickups, ...this.recyclingCenters];
  }

  _getMatrixIndex(point) {
    const allPts = this._getAllPoints();
    return allPts.findIndex(p => p.latitude === point.latitude && p.longitude === point.longitude);
  }

  _getDistance(p1, p2) {
    if (this.distanceMatrix) {
      const idx1 = this._getMatrixIndex(p1);
      const idx2 = this._getMatrixIndex(p2);
      if (idx1 !== -1 && idx2 !== -1 && this.distanceMatrix.distances[idx1][idx2] !== undefined) {
        return this.distanceMatrix.distances[idx1][idx2];
      }
    }
    return haversineKm(_lat(p1), _lng(p1), _lat(p2), _lng(p2));
  }

  _determineBestK(pickups) {
    const maxK = Math.max(1, Math.min(this.drivers.length, pickups.length));
    const totalWeight = this._getTotalWeight(pickups);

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

  _kMeansClusters(pickups, k, capacities) {
    const n = pickups.length;
    if (k >= n) return { clusters: Array.from({ length: n }, (_, i) => [i]), unassignedIndices: [] };

    const pts = pickups.map(p => {
      const window = parseTimeSlotToWindow(p.time_slot) || { start: 540, end: 1020 };
      return { lat: _lat(p), lng: _lng(p), start: window.start, end: window.end, weight: _toNum(p.estimated_weight) || 0 };
    });

    const TIME_PENALTY_KM_PER_HOUR = 15.0;
    const stDist = (p1, p2) => {
      const geoDist = this._getDistance(p1, p2);
      let timeGapMins = 0;
      if (p1.end < p2.start) timeGapMins = p2.start - p1.end;
      else if (p2.end < p1.start) timeGapMins = p1.start - p2.end;
      const timePenalty = (timeGapMins / 60) * TIME_PENALTY_KM_PER_HOUR;
      return geoDist + timePenalty;
    };

    const centroids = [];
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
    let unassignedIndices = [];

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

    const clusters = Array.from({ length: k }, () => []);
    for (let i = 0; i < n; i++) {
      const c = assignments[i];
      if (c === -1) continue;
      clusters[c].push(i);
    }
    return { clusters, unassignedIndices };
  }

  _driverClusters(pickups, driverCapacities) {
    const k = Math.min(this.drivers.length, pickups.length);
    const clusters = Array.from({ length: k }, () => []);
    const remaining = driverCapacities.slice(0, k).map(c => c ?? this.defaultVehicleCapacityKg);
    const unassignedIndices = [];

    const sortedIndices = Array.from({ length: pickups.length }, (_, i) => i)
      .sort((a, b) => (_toNum(pickups[b].estimated_weight) || 0) - (_toNum(pickups[a].estimated_weight) || 0));

    for (const i of sortedIndices) {
      const ptWeight = _toNum(pickups[i].estimated_weight) || 0;
      let bestD = Infinity;
      let bestIdx = -1;

      for (let d = 0; d < k; d++) {
        if (remaining[d] < ptWeight) continue;
        const dist = this._getDistance(pickups[i], this.drivers[d]);
        if (dist < bestD) {
          bestD = dist;
          bestIdx = d;
        }
      }

      if (bestIdx === -1) {
        unassignedIndices.push(i);
        continue;
      }

      clusters[bestIdx].push(i);
      remaining[bestIdx] -= ptWeight;
    }

    return { clusters, unassignedIndices };
  }

  _findNearestDriver(cluster, used, minCapacity) {
    if (cluster.length === 0) return null;

    let centLat = 0;
    let centLng = 0;
    for (const p of cluster) {
      centLat += _lat(p);
      centLng += _lng(p);
    }
    centLat /= cluster.length;
    centLng /= cluster.length;

    let best = null;
    let bestD = Infinity;

    for (const d of this.drivers) {
      if (d.user_id && used.has(d.user_id)) continue;

      if (minCapacity !== undefined) {
        const dCapacity = _toNum(d.vehicle_capacity_kg) ?? this.defaultVehicleCapacityKg;
        if (dCapacity < minCapacity) continue;
      }

      const dLat = _toNum(d.latitude);
      const dLng = _toNum(d.longitude);
      if (dLat == null || dLng == null) continue;

      const dist = this._getDistance({ latitude: centLat, longitude: centLng }, d);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }

    if (!best) {
      for (const d of this.drivers) {
        if (d.user_id && !used.has(d.user_id)) {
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

  _findNearestCenter(cluster) {
    let centLat = 0;
    let centLng = 0;
    for (const p of cluster) {
      centLat += _lat(p);
      centLng += _lng(p);
    }
    centLat /= cluster.length;
    centLng /= cluster.length;

    let best = this.recyclingCenters[0];
    let bestD = Infinity;

    for (const c of this.recyclingCenters) {
      const d = this._getDistance({ latitude: centLat, longitude: centLng }, c);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  planWithDetails() {
    if (this.pickups.length === 0) {
      return { routes: [], unassignedPickups: [], totalDrivers: 0, totalDistanceKm: 0, totalPickups: 0, routeDetails: [] };
    }

    const driverCapacities = this._getDriverCapacities();
    const capacitiesSorted = [...driverCapacities].sort((a, b) => b - a);
    const maxDriverCapacity = capacitiesSorted[0] ?? this.defaultVehicleCapacityKg;
    const { planPickups, overweightPickups } = this._splitOverweightPickups(this.pickups, maxDriverCapacity);

    if (planPickups.length === 0) {
      return {
        routes: [],
        unassignedPickups: overweightPickups,
        totalDrivers: 0,
        totalDistanceKm: 0,
        totalPickups: 0,
        capacityShortfallKg: overweightPickups.length > 0 ? this._getTotalWeight(overweightPickups) : undefined,
        routeDetails: []
      };
    }

    const totalWeight = this._getTotalWeight(planPickups);
    const totalCapacity = capacitiesSorted.reduce((sum, c) => sum + c, 0);
    const capacityShortfallKg = Math.max(0, totalWeight - totalCapacity);
    const recommendedAdditionalDrivers = this._estimateAdditionalDrivers(capacityShortfallKg, capacitiesSorted);

    let clusters = [];
    let unassignedIndices = [];

    if (CLUSTER_MODE === 'driver') {
      const driverResult = this._driverClusters(planPickups, driverCapacities);
      clusters = driverResult.clusters;
      unassignedIndices = driverResult.unassignedIndices;
    } else {
      const bestK = this._determineBestK(planPickups);
      const result = this._kMeansClusters(planPickups, bestK, capacitiesSorted);
      clusters = result.clusters;
      unassignedIndices = result.unassignedIndices;
    }
    const unassignedPickups = [
      ...overweightPickups,
      ...unassignedIndices.map((i) => planPickups[i])
    ];

    const usedDrivers = new Set();
    const routes = [];
    const routeDetails = [];

    const sortedClusters = clusters.map(clusterIndices => {
      const clusterPickups = clusterIndices.map(i => planPickups[i]);
      const weight = clusterPickups.reduce((sum, p) => sum + (_toNum(p.estimated_weight) || 0), 0);
      return { clusterPickups, weight };
    }).sort((a, b) => b.weight - a.weight);

    for (const { clusterPickups, weight } of sortedClusters) {
      if (clusterPickups.length === 0) continue;

      let driver = this._findNearestDriver(clusterPickups, usedDrivers, weight);
      if (!driver) {
        unassignedPickups.push(...clusterPickups);
        continue;
      }

      usedDrivers.add(driver.user_id);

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
        }
        return p;
      });

      routes.push({
        driver,
        pickups: orderedPickups,
        recyclingCenter: center,
        totalDistanceKm: result.totalDistanceKm
      });

      routeDetails.push({
        driver,
        center,
        clusterPickups,
        orderedPickups,
        totalDistanceKm: result.totalDistanceKm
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
      routeDetails
    };
  }
}

// ─── Distance Helpers for Demo ───────────────────────────────────────────────
function getDistanceKm(p1, p2, matrix, allPoints) {
  if (matrix && matrix.distances) {
    const idx1 = allPoints.findIndex(p => _lat(p) === _lat(p1) && _lng(p) === _lng(p1));
    const idx2 = allPoints.findIndex(p => _lat(p) === _lat(p2) && _lng(p) === _lng(p2));
    if (idx1 !== -1 && idx2 !== -1 && matrix.distances[idx1][idx2] !== undefined) {
      return matrix.distances[idx1][idx2];
    }
  }
  return haversineKm(_lat(p1), _lng(p1), _lat(p2), _lng(p2));
}

function naiveRouteDistance(start, pickups, end, matrix, allPoints) {
  if (pickups.length === 0) return 0;
  let dist = getDistanceKm(start, pickups[0], matrix, allPoints);
  for (let i = 0; i < pickups.length - 1; i++) {
    dist += getDistanceKm(pickups[i], pickups[i + 1], matrix, allPoints);
  }
  dist += getDistanceKm(pickups[pickups.length - 1], end, matrix, allPoints);
  return dist;
}

function buildPath(start, pickupsOrdered, end) {
  return [
    { lat: _lat(start), lng: _lng(start) },
    ...pickupsOrdered.map(p => ({ lat: _lat(p), lng: _lng(p) })),
    { lat: _lat(end), lng: _lng(end) }
  ];
}

// ─── MAIN ────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n===================================================');
  console.log('🚛 2R Route Optimizer — Functional Demo');
  console.log('===================================================\n');
  console.log(`📍 Generating ${NUM_PICKUPS} random pickup points across Penang...`);
  console.log(USE_MATRIX
    ? '📡 Using OSRM distance matrix (same as app routing config).'
    : '⚠️  Distance matrix disabled in config; optimizer will use haversine fallback.');

  const pickups = await Promise.all(Array.from({ length: NUM_PICKUPS }, (_, i) => randomPickup(i)));
  const totalWeight = pickups.reduce((sum, p) => sum + (_toNum(p.estimated_weight) || 0), 0);
  const minDriversByWeight = Math.max(1, Math.ceil(totalWeight / DEFAULT_CAPACITY_KG));
  const driverCount = DRIVERS_ARG != null
    ? Math.max(DRIVERS_ARG, minDriversByWeight)
    : minDriversByWeight;
  const drivers = await buildDrivers(driverCount, totalWeight);

  console.log(`👷 Assigning routes to ${driverCount} driver(s)...` +
    (DRIVERS_ARG != null ? ` (min by weight: ${minDriversByWeight})` : '') + '\n');
  console.log(`🧭 Cluster mode: ${CLUSTER_MODE === 'driver' ? 'Driver-centric' : 'K-means'}\n`);

  const planner = new MultiRouteVRPPlanner({
    pickups,
    drivers,
    recyclingCenters: RECYCLING_CENTERS,
    maxRouteDistanceKm: 40
  });

  const planResult = await planner.planAsyncWithDetails();
  const routeDetails = planResult.routeDetails || [];

  if (routeDetails.length === 0) {
    console.log('⚠️  No routes generated. Check driver capacity or pickup weights.');
    return;
  }

  const allPoints = [...drivers, ...pickups, ...RECYCLING_CENTERS];
  const matrix = planner.distanceMatrix;

  const routeResults = [];
  for (let i = 0; i < routeDetails.length; i++) {
    const detail = routeDetails[i];
    const driver = detail.driver;
    const center = detail.center;
    const clusterPickups = detail.clusterPickups;
    const optimizedPickups = detail.orderedPickups;

    const naiveDistance = naiveRouteDistance(driver, clusterPickups, center, matrix, allPoints);
    const optimizedDistance = detail.totalDistanceKm;
    const savings = naiveDistance - optimizedDistance;
    const savingsPercent = naiveDistance > 0 ? ((savings / naiveDistance) * 100).toFixed(1) : '0.0';

    console.log(`  👤 Driver: ${driver.name}`);
    console.log(`     📦 Stops: ${clusterPickups.length}`);
    console.log(`     🔴 Naive Route:      ${naiveDistance.toFixed(2)} km`);
    console.log(`     🟢 Optimized Route:  ${optimizedDistance.toFixed(2)} km`);
    console.log(`     ✂️  Saved: ${savings.toFixed(2)} km (${savingsPercent}%)\n`);

    const naivePoints = buildPath(driver, clusterPickups, center);
    const gaPoints = buildPath(driver, optimizedPickups, center);

    const naivePath = await fetchRouteGeometry(naivePoints);
    const gaPath = await fetchRouteGeometry(gaPoints);

    routeResults.push({
      driver,
      clusterPickups,
      optimizedPickups,
      center,
      naivePath,
      gaPath,
      naiveKm: naiveDistance,
      gaKm: optimizedDistance
    });
  }

  const totalNaive = routeResults.reduce((s, r) => s + r.naiveKm, 0);
  const totalGA = routeResults.reduce((s, r) => s + r.gaKm, 0);
  const totalSaved = totalNaive - totalGA;

  console.log('─── Total Summary ─────────────────────────────────');
  console.log(`  Naive:     ${totalNaive.toFixed(2)} km`);
  console.log(`  Optimized: ${totalGA.toFixed(2)} km`);
  console.log(`  Total Saved: ${totalSaved.toFixed(2)} km (${((totalSaved / totalNaive) * 100).toFixed(1)}%)`);

  const driverColors = ['#e74c3c', '#3498db', '#9b59b6', '#e67e22', '#1abc9c'];

  const routesJson = JSON.stringify(routeResults.map((r, di) => ({
    driver: r.driver,
    stops: r.optimizedPickups,
    center: r.center,
    naive: r.naivePath,
    ga: r.gaPath,
    naiveKm: r.naiveKm,
    gaKm: r.gaKm,
    color: driverColors[di % driverColors.length]
  })));

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>2R Route Optimizer Demo</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f4f4f0; color: #1a1c19; }
    header { background: #3e683e; color: white; padding: 24px 32px; }
    header h1 { font-size: 26px; font-weight: 900; }
    header p  { font-size: 14px; opacity: 0.85; margin-top: 4px; }
    .summary-bar { display: flex; gap: 16px; padding: 20px 32px; background: white; border-bottom: 1px solid #e2e3dd; flex-wrap: wrap; }
    .stat { text-align: center; padding: 12px 24px; border-radius: 12px; }
    .stat .val { font-size: 28px; font-weight: 900; }
    .stat .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.7; margin-top: 2px; }
    .stat.red   { background: #fee2e2; color: #991b1b; }
    .stat.green { background: #dcfce7; color: #14532d; }
    .stat.gold  { background: #fef9c3; color: #92400e; }
    .controls { padding: 16px 32px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .toggle-btn { padding: 10px 20px; border-radius: 24px; border: none; cursor: pointer; font-size: 13px; font-weight: bold; }
    .toggle-btn.active { background: #3e683e; color: white; }
    .toggle-btn.inactive { background: #e2e3dd; color: #424940; }
    .driver-legend { display: flex; gap: 12px; flex-wrap: wrap; }
    .driver-badge { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: bold; }
    .driver-badge .dot { width: 12px; height: 12px; border-radius: 50%; }
    #map { width: 100%; height: 60vh; }
    .route-table-wrapper { padding: 24px 32px; }
    table { width: 100%; border-collapse: collapse; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
    th { background: #3e683e; color: white; text-align: left; padding: 14px 16px; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; }
    td { padding: 14px 16px; border-bottom: 1px solid #f4f4ee; font-size: 13px; }
    tr:last-child td { border-bottom: none; }
    .saved { color: #15803d; font-weight: bold; }
  </style>
</head>
<body>
<header>
  <h1>🚛 2R Route Optimizer — Functional Demo</h1>
  <p>Genetic Algorithm vs Naive routing for ${NUM_PICKUPS} pickup points across ${drivers.length} driver(s) in Penang</p>
</header>

<div class="summary-bar">
  <div class="stat red">
    <div class="val">${totalNaive.toFixed(1)} km</div>
    <div class="lbl">🔴 Naive Total</div>
  </div>
  <div class="stat green">
    <div class="val">${totalGA.toFixed(1)} km</div>
    <div class="lbl">🟢 Optimized Total</div>
  </div>
  <div class="stat gold">
    <div class="val">${totalSaved.toFixed(1)} km</div>
    <div class="lbl">✂️ Distance Saved (${((totalSaved/totalNaive)*100).toFixed(1)}%)</div>
  </div>
</div>

<div class="controls">
  <strong>View:</strong>
  <button class="toggle-btn active" id="btn-ga" onclick="showRoute('ga')">🟢 Optimized (GA)</button>
  <button class="toggle-btn inactive" id="btn-naive" onclick="showRoute('naive')">🔴 Naive</button>
  <button class="toggle-btn inactive" id="btn-both" onclick="showRoute('both')">⚖️ Both</button>
  <div class="driver-legend" id="driver-legend"></div>
</div>

<div id="map"></div>

<div class="route-table-wrapper">
  <table>
    <thead><tr><th>Driver</th><th>Stops</th><th>Naive (km)</th><th>Optimized (km)</th><th>Saved</th><th>% Saved</th></tr></thead>
    <tbody id="tbody"></tbody>
  </table>
</div>

<script>
const routes = ${routesJson};
function formatMinsToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = Math.floor(mins % 60);
  const ampm = h >= 12 && h < 24 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return displayH + ':' + String(m).padStart(2, '0') + ' ' + ampm;
}
const map = L.map('map').setView([5.36, 100.32], 12);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

let naiveLayers = [], gaLayers = [];

routes.forEach((r, di) => {
  const color = r.color;

  const driverIcon = L.divIcon({
    html: '<div style="background:' + color + ';color:white;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:11px;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)">' + (di + 1) + '</div>',
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
  L.marker([r.driver.latitude, r.driver.longitude], { icon: driverIcon }).addTo(map)
    .bindPopup('<b>🚗 Driver: ' + r.driver.name + '</b><br/>Start Location');

  r.stops.forEach((s, si) => {
    const timeSlot = s.time_slot ? 'Time Window: ' + s.time_slot : 'Time Window: Any';
    const etaText = s.eta_arrival_mins != null
      ? 'ETA: ' + formatMinsToTime(s.eta_arrival_mins)
      : 'ETA: N/A';
    const stopIcon = L.divIcon({
      html: '<div style="background:white;border:2px solid ' + color + ';border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:bold;color:' + color + '">' + (si + 1) + '</div>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
    L.marker([s.latitude, s.longitude], { icon: stopIcon }).addTo(map)
      .bindPopup('<b>📦 ' + s.label + '</b><br/>Driver: ' + r.driver.name + '<br/>' + timeSlot + '<br/>' + etaText);
  });

  L.circleMarker([r.center.latitude, r.center.longitude], { radius: 12, color: '#1a1c19', fillColor: '#a2d19f', fillOpacity: 1, weight: 3 }).addTo(map)
    .bindPopup('<b>♻️ ' + r.center.name + '</b><br/>Recycling Drop-off');

  const naiveLine = L.polyline(r.naive, { color: '#ef4444', weight: 3, dashArray: '8 6', opacity: 0.8 });
  naiveLayers.push(naiveLine);

  const gaLine = L.polyline(r.ga, { color, weight: 4, opacity: 0.9 });
  gaLayers.push(gaLine);
});

function showRoute(mode) {
  naiveLayers.forEach(l => map.removeLayer(l));
  gaLayers.forEach(l => map.removeLayer(l));
  document.getElementById('btn-naive').className = 'toggle-btn inactive';
  document.getElementById('btn-ga').className = 'toggle-btn inactive';
  document.getElementById('btn-both').className = 'toggle-btn inactive';

  if (mode === 'naive' || mode === 'both') naiveLayers.forEach(l => l.addTo(map));
  if (mode === 'ga' || mode === 'both') gaLayers.forEach(l => l.addTo(map));
  document.getElementById('btn-' + mode).className = 'toggle-btn active';
}
showRoute('ga');

const legend = document.getElementById('driver-legend');
routes.forEach((r) => {
  legend.innerHTML += '<div class="driver-badge"><div class="dot" style="background:' + r.color + '"></div><span>' + r.driver.name + '</span></div>';
});

const tbody = document.getElementById('tbody');
routes.forEach((r) => {
  const saved = r.naiveKm - r.gaKm;
  const pct = ((saved / r.naiveKm) * 100).toFixed(1);
  tbody.innerHTML += '<tr>' +
    '<td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + r.color + ';margin-right:6px"></span>' + r.driver.name + '</td>' +
    '<td>' + r.stops.length + '</td>' +
    '<td>' + r.naiveKm.toFixed(2) + '</td>' +
    '<td>' + r.gaKm.toFixed(2) + '</td>' +
    '<td class="saved">-' + saved.toFixed(2) + ' km</td>' +
    '<td class="saved">' + pct + '%</td>' +
  '</tr>';
});
<\/script>
</body>
</html>`;

  const reportPath = path.join(__dirname, 'route_demo_report.html');
  fs.writeFileSync(reportPath, html);

  console.log('\n🎉 Done! An interactive map report has been generated:');
  console.log(`   👉 ${reportPath}`);
  console.log('   Double click it to open in your browser!\n');
}

main().catch(console.error);