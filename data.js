/**
 * data.js — Simulated API layer for Fleet & Maintenance KPI Dashboard
 *
 * All data is mock JSON. In production, replace fetchFleetData() and
 * fetchMaintenanceData() with real fetch() calls to your backend API.
 *
 * Data covers: 8 vehicles, 12 months (Jan–Dec 2025)
 */

/* ─────────────────────────────────────────────────────────────
   VEHICLE MASTER LIST
───────────────────────────────────────────────────────────── */
const VEHICLES = [
  { id: "V001", name: "Farm Truck",   type: "Heavy Truck",   plate: "JHB-001-GP" },
  { id: "V002", name: "DH Van",      type: "Light Van",     plate: "JHB-002-GP" },
  { id: "V003", name: "Ubuntu Truck",   type: "Heavy Truck",   plate: "CPT-003-WC" },
  { id: "V004", name: "Security Delta",  type: "Pickup",        plate: "DBN-004-KZ" },
  { id: "V005", name: "Utong Bus",   type: "Passenger Bus", plate: "JHB-005-GP" },
  { id: "V006", name: "Quantum Van",      type: "Light Van",     plate: "PTA-006-GP" },
  { id: "V007", name: "Grounds Truck",     type: "Heavy Truck",   plate: "CPT-007-WC" },
  { id: "V008", name: "Farm Pickup",  type: "Pickup",        plate: "JHB-008-GP" },
];

/* ─────────────────────────────────────────────────────────────
   MONTHLY LABELS (Jan–Dec 2025)
───────────────────────────────────────────────────────────── */
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/* ─────────────────────────────────────────────────────────────
   MOCK FLEET DATA
   Includes: monthly fuel consumption, downtime, distance,
   utilization and per-vehicle operational detail.
───────────────────────────────────────────────────────────── */
const _fleetRawData = {
  /* Fuel consumption in litres per month (fleet total) */
  fuelConsumptionMonthly: [3820, 3560, 3980, 3750, 4100, 4320, 4080, 3960, 3700, 3850, 4200, 4450],

  /* Downtime in hours per month (fleet total) */
  downtimeMonthly: [42, 38, 55, 30, 48, 62, 45, 38, 50, 44, 57, 36],

  /* Total distance covered per month in km */
  distanceMonthly: [48200, 43100, 51300, 46800, 52700, 55900, 53200, 49600, 47800, 50100, 54300, 57800],

  /* Per-vehicle operational snapshot (current period) */
  vehicles: [
    { id:"V001", name:"Farm Truck",   type:"Heavy Truck",   distance:9800,  fuelUsed:820,  status:"Active",      maintenanceCost:2400, activeHours:520, totalHours:672, downtime:18 },
    { id:"V002", name:"DH Van",      type:"Light Van",     distance:7200,  fuelUsed:480,  status:"Active",      maintenanceCost:1100, activeHours:540, totalHours:672, downtime:8  },
    { id:"V003", name:"Ubuntu Truck",   type:"Heavy Truck",   distance:8900,  fuelUsed:790,  status:"In Repair",   maintenanceCost:3800, activeHours:390, totalHours:672, downtime:62 },
    { id:"V004", name:"Security Pickup",  type:"Pickup",        distance:6100,  fuelUsed:410,  status:"Active",      maintenanceCost:950,  activeHours:560, totalHours:672, downtime:12 },
    { id:"V005", name:"Utong Bus",   type:"Passenger Bus", distance:11400, fuelUsed:980,  status:"Active",      maintenanceCost:2100, activeHours:510, totalHours:672, downtime:22 },
    { id:"V006", name:"Quantum Van",      type:"Light Van",     distance:6800,  fuelUsed:460,  status:"Maintenance", maintenanceCost:1450, activeHours:430, totalHours:672, downtime:35 },
    { id:"V007", name:"Grounds Truck",     type:"Heavy Truck",   distance:9200,  fuelUsed:810,  status:"Active",      maintenanceCost:2750, activeHours:505, totalHours:672, downtime:25 },
    { id:"V008", name:"Farm Pickup",  type:"Pickup",        distance:5800,  fuelUsed:390,  status:"Active",      maintenanceCost:880,  activeHours:580, totalHours:672, downtime:6  },
  ],

  /* Summary KPIs (current period) */
  summary: {
    utilizationRate:  78.4,   /* %  */
    fuelEfficiency:   13.2,   /* km/L */
    totalDistance:    65200,  /* km  */
    totalFuelConsumed:4140,   /* L   */
    idleTime:         187,    /* hrs */
    fleetAvailability:84.6,   /* %  */
    totalDowntime:    188,    /* hrs */
    uptime:           86.2,   /* %  */
    costPerKm:        2.34,   /* $    /km */
  },
};

/* ─────────────────────────────────────────────────────────────
   MOCK MAINTENANCE DATA
   Includes: per-vehicle cost, scheduled vs unscheduled split,
   breakdown counts, MTTR and MTBF trends.
───────────────────────────────────────────────────────────── */
const _maintenanceRawData = {
  /* Summary KPIs (current period) */
  summary: {
    mttr:              4.8,  /* hrs — Mean Time To Repair     */
    mtbf:             298,   /* hrs — Mean Time Between Failures */
    avgCostPerVehicle:1929,  /* $   */
    totalBreakdowns:    16,
    scheduledPct:      64,   /* %  */
    unscheduledPct:    36,   /* %  */
    totalMaintenanceCost: 15430, /* $ */
  },

  /* Maintenance cost per vehicle */
  costPerVehicle: [
    { vehicleId:"V001", vehicleName:"Farm Truck",  cost:2400 },
    { vehicleId:"V002", vehicleName:"DH Van",     cost:1100 },
    { vehicleId:"V003", vehicleName:"Ubuntu Truck",  cost:3800 },
    { vehicleId:"V004", vehicleName:"Security Pickup", cost:950  },
    { vehicleId:"V005", vehicleName:"Utong Bus",  cost:2100 },
    { vehicleId:"V006", vehicleName:"Quantum Van",     cost:1450 },
    { vehicleId:"V007", vehicleName:"Grounds Truck",    cost:2750 },
    { vehicleId:"V008", vehicleName:"Farm Pickup", cost:880  },
  ],

  /* MTTR trend per month */
  mttrMonthly: [5.2, 4.8, 6.1, 4.0, 5.5, 7.2, 4.9, 4.2, 5.8, 4.6, 6.0, 3.8],

  /* Breakdown count per month */
  breakdownsMonthly: [1, 1, 3, 1, 2, 3, 1, 1, 2, 2, 2, 0],

  /* Individual maintenance events */
  events: [
    { date:"2025-01-14", vehicleId:"V003", type:"Scheduled",   description:"Oil change & filter",      cost:650,  duration:2.5 },
    { date:"2025-01-28", vehicleId:"V001", type:"Unscheduled", description:"Brake pad replacement",    cost:1200, duration:4.0 },
    { date:"2025-02-09", vehicleId:"V005", type:"Scheduled",   description:"Tyre rotation & balance",  cost:480,  duration:1.5 },
    { date:"2025-02-22", vehicleId:"V007", type:"Scheduled",   description:"Service + air filter",     cost:880,  duration:3.0 },
    { date:"2025-03-05", vehicleId:"V003", type:"Unscheduled", description:"Engine overheating repair",cost:2400, duration:8.0 },
    { date:"2025-03-18", vehicleId:"V002", type:"Scheduled",   description:"Transmission service",     cost:750,  duration:2.5 },
    { date:"2025-03-29", vehicleId:"V006", type:"Unscheduled", description:"Alternator replacement",   cost:1800, duration:6.0 },
    { date:"2025-04-12", vehicleId:"V004", type:"Scheduled",   description:"Full vehicle service",     cost:950,  duration:3.5 },
    { date:"2025-05-03", vehicleId:"V001", type:"Unscheduled", description:"Radiator leak repair",     cost:1600, duration:5.5 },
    { date:"2025-05-20", vehicleId:"V008", type:"Scheduled",   description:"Oil change",               cost:380,  duration:1.0 },
    { date:"2025-06-07", vehicleId:"V005", type:"Unscheduled", description:"Gearbox repair",           cost:3200, duration:9.0 },
    { date:"2025-06-14", vehicleId:"V003", type:"Scheduled",   description:"Brake system service",     cost:1100, duration:4.0 },
    { date:"2025-06-25", vehicleId:"V007", type:"Unscheduled", description:"Starter motor replacement",cost:1400, duration:5.0 },
    { date:"2025-07-09", vehicleId:"V002", type:"Scheduled",   description:"Air con service",          cost:620,  duration:2.0 },
    { date:"2025-08-15", vehicleId:"V004", type:"Scheduled",   description:"Tyre replacement (2)",     cost:1800, duration:2.5 },
    { date:"2025-09-22", vehicleId:"V006", type:"Unscheduled", description:"Power steering repair",    cost:1750, duration:6.5 },
  ],
};

/* ─────────────────────────────────────────────────────────────
   SIMULATED ASYNC API FUNCTIONS
   Wraps raw data in a Promise with artificial 300ms latency
   to simulate a real network request.
───────────────────────────────────────────────────────────── */

/**
 * Fetches fleet operational data.
 * @param {Object} [filters={}] - Optional filters: { vehicleId, startMonth, endMonth }
 * @returns {Promise<Object>} Fleet data payload
 */
async function fetchFleetData(filters = {}) {
  return new Promise((resolve) => {
    setTimeout(() => {
      let data = JSON.parse(JSON.stringify(_fleetRawData)); /* deep clone */

      /* Apply vehicle filter to vehicles array */
      if (filters.vehicleId && filters.vehicleId !== "ALL") {
        data.vehicles = data.vehicles.filter(v => v.id === filters.vehicleId);
      }

      /* Apply month range filter to monthly arrays */
      if (filters.startMonth !== undefined && filters.endMonth !== undefined) {
        const s = filters.startMonth;
        const e = filters.endMonth + 1;
        data.fuelConsumptionMonthly = data.fuelConsumptionMonthly.slice(s, e);
        data.downtimeMonthly        = data.downtimeMonthly.slice(s, e);
        data.distanceMonthly        = data.distanceMonthly.slice(s, e);
        data.labels                 = MONTHS.slice(s, e);
      } else {
        data.labels = [...MONTHS];
      }

      resolve({ success: true, data, timestamp: new Date().toISOString() });
    }, 300);
  });
}

/**
 * Fetches maintenance KPI data.
 * @param {Object} [filters={}] - Optional filters: { vehicleId, startMonth, endMonth }
 * @returns {Promise<Object>} Maintenance data payload
 */
async function fetchMaintenanceData(filters = {}) {
  return new Promise((resolve) => {
    setTimeout(() => {
      let data = JSON.parse(JSON.stringify(_maintenanceRawData)); /* deep clone */

      /* Apply vehicle filter */
      if (filters.vehicleId && filters.vehicleId !== "ALL") {
        data.costPerVehicle = data.costPerVehicle.filter(v => v.vehicleId === filters.vehicleId);
        data.events         = data.events.filter(e => e.vehicleId === filters.vehicleId);
      }

      /* Apply month range filter to monthly arrays */
      if (filters.startMonth !== undefined && filters.endMonth !== undefined) {
        const s = filters.startMonth;
        const e = filters.endMonth + 1;
        data.mttrMonthly        = data.mttrMonthly.slice(s, e);
        data.breakdownsMonthly  = data.breakdownsMonthly.slice(s, e);
        data.labels             = MONTHS.slice(s, e);
      } else {
        data.labels = [...MONTHS];
      }

      resolve({ success: true, data, timestamp: new Date().toISOString() });
    }, 300);
  });
}

/**
 * Fetches vehicle master list.
 * @returns {Promise<Array>} Array of vehicle objects
 */
async function fetchVehicles() {
  return new Promise((resolve) => {
    setTimeout(() => resolve(JSON.parse(JSON.stringify(VEHICLES))), 100);
  });
}
