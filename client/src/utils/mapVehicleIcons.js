import L from 'leaflet';

/**
 * Spherical Forward Trajectory Bearing Angle (0° to 360°)
 * Calculates the exact compass heading from (lat1, lon1) to (lat2, lon2)
 */
export function calculateBearing(lat1, lon1, lat2, lon2) {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return 0;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const lat1Rad = lat1 * Math.PI / 180;
  const lat2Rad = lat2 * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2Rad);
  const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) - Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);
  const brng = Math.atan2(y, x) * 180 / Math.PI;
  return (brng + 360) % 360;
}

/**
 * Linear Interpolation (Lerp) for 60 FPS smooth motion
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Pure 2D Top-Down Vector Sprites facing exactly 0° North (Cabin facing Up, Y=0)
 * Designed with antialiased vector geometry, realistic vehicle proportions, and drop shadows
 */
export const TOP_DOWN_VEHICLE_SVGS = {
  // 1. Bike / Scooter / 2-Wheeler (Top-Down, 0° North)
  bike: `
    <svg class="vehicle-topdown-svg" viewBox="0 0 60 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Front Wheel (North) -->
      <rect x="27" y="2" width="6" height="18" rx="3" fill="#0F172A" stroke="#334155" stroke-width="1.2"/>
      <line x1="30" y1="5" x2="30" y2="17" stroke="#64748B" stroke-width="1.5"/>
      
      <!-- Front Forks & Fairing -->
      <path d="M24 14h12v7H24z" fill="#1E293B"/>
      <line x1="21" y1="18" x2="25" y2="24" stroke="#94A3B8" stroke-width="2"/>
      <line x1="39" y1="18" x2="35" y2="24" stroke="#94A3B8" stroke-width="2"/>

      <!-- Handlebars & Grips -->
      <path d="M11 24h38" stroke="#1E293B" stroke-width="3" stroke-linecap="round"/>
      <rect x="9" y="22" width="5" height="4" rx="1.5" fill="#0F172A"/>
      <rect x="46" y="22" width="5" height="4" rx="1.5" fill="#0F172A"/>

      <!-- Rear-View Mirrors -->
      <circle cx="8" cy="19" r="3.5" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>
      <circle cx="52" cy="19" r="3.5" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>

      <!-- Headlight Cowl (ZyperGo Gold) -->
      <path d="M23 21h14l2 7H21l2-7z" fill="#FFB703" stroke="#D97706" stroke-width="1"/>
      <ellipse cx="30" cy="22" rx="4.5" ry="1.5" fill="#FEF08A"/>

      <!-- Fuel Tank / Body Chassis -->
      <path d="M22 28c0-3 3-5 8-5s8 2 8 5v16c0 4-3 7-8 7s-8-3-8-7V28z" fill="#F59E0B" stroke="#B45309" stroke-width="1.2"/>

      <!-- Driver Helmet (Facing North) -->
      <circle cx="30" cy="40" r="8" fill="#0F172A" stroke="#334155" stroke-width="1.5"/>
      <!-- Visor pointing North -->
      <path d="M24 37c1.5-3.5 10.5-3.5 12 0" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round"/>

      <!-- Rider Leather Seat -->
      <path d="M23 48h14v18c0 3-3 5-7 5s-7-2-7-5V48z" fill="#0F172A"/>

      <!-- ZyperGo Express Courier Box (Rear) -->
      <rect x="17" y="70" width="26" height="22" rx="3.5" fill="#FB5C00" stroke="#FFFFFF" stroke-width="1.5"/>
      <rect x="21" y="74" width="18" height="14" rx="2" fill="#E11D48"/>
      <path d="M25 81h10" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      <path d="M30 76v10" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>

      <!-- Rear Taillight & Mudguard -->
      <rect x="26" y="93" width="8" height="3" rx="1.5" fill="#EF4444"/>
      <rect x="27.5" y="88" width="5" height="10" rx="2" fill="#1E293B"/>
    </svg>
  `,

  // 2. 3-Wheeler / Auto Rickshaw (Top-Down, 0° North)
  three_wheeler: `
    <svg class="vehicle-topdown-svg" viewBox="0 0 70 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Front Wheel (North) -->
      <rect x="32" y="2" width="6" height="16" rx="3" fill="#0F172A" stroke="#334155" stroke-width="1.2"/>
      
      <!-- Front Tapered Nose & Mudguard -->
      <path d="M25 12h20l4 10H21l4-10z" fill="#059669" stroke="#047857" stroke-width="1.2"/>
      <line x1="20" y1="18" x2="15" y2="15" stroke="#334155" stroke-width="2"/>
      <line x1="50" y1="18" x2="55" y2="15" stroke="#334155" stroke-width="2"/>
      <!-- Side Mirrors -->
      <circle cx="14" cy="14" r="3.5" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>
      <circle cx="56" cy="14" r="3.5" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>

      <!-- Curved Front Windshield -->
      <path d="M21 22c3.5-4 24.5-4 28 0l2 6H19l2-6z" fill="#BAE6FD" fill-opacity="0.85" stroke="#0284C7" stroke-width="1.2"/>

      <!-- Auto Rickshaw Canopy Roof (Iconic Yellow Top with Green Accents) -->
      <path d="M15 28c0-3 3-4 6-4h28c3 0 6 1 6 4l4 56c0 4-3 6-7 6H18c-4 0-7-2-7-6l4-56z" fill="#EAB308" stroke="#CA8A04" stroke-width="1.5"/>
      <!-- Canopy Roof Highlight Panels -->
      <rect x="21" y="32" width="28" height="52" rx="3" fill="#FACC15"/>
      <line x1="21" y1="48" x2="49" y2="48" stroke="#EAB308" stroke-width="1.8"/>
      <line x1="21" y1="66" x2="49" y2="66" stroke="#EAB308" stroke-width="1.8"/>

      <!-- Driver Cockpit Area -->
      <rect x="26" y="34" width="18" height="11" rx="3" fill="#0F172A" fill-opacity="0.45"/>

      <!-- Rear Wheels (Left & Right) -->
      <rect x="8" y="68" width="6" height="18" rx="2.5" fill="#0F172A" stroke="#334155" stroke-width="1"/>
      <rect x="56" y="68" width="6" height="18" rx="2.5" fill="#0F172A" stroke="#334155" stroke-width="1"/>

      <!-- Rear Taillights -->
      <rect x="17" y="89" width="7" height="3" rx="1" fill="#EF4444"/>
      <rect x="46" y="89" width="7" height="3" rx="1" fill="#EF4444"/>
    </svg>
  `,

  // 3. Mini Truck / Tata Ace / Pickup 8ft / 9ft (Top-Down, 0° North)
  mini_truck: `
    <svg class="vehicle-topdown-svg" viewBox="0 0 76 110" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Front Heavy Bumper & Headlights (North) -->
      <rect x="16" y="2" width="44" height="6" rx="2.5" fill="#0F172A"/>
      <rect x="18" y="2" width="7" height="3" rx="1" fill="#FEF08A"/>
      <rect x="51" y="2" width="7" height="3" rx="1" fill="#FEF08A"/>

      <!-- Extended Side Mirrors -->
      <rect x="7" y="16" width="6" height="11" rx="2" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>
      <line x1="13" y1="21" x2="17" y2="21" stroke="#334155" stroke-width="2"/>
      <rect x="63" y="16" width="6" height="11" rx="2" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>
      <line x1="59" y1="21" x2="63" y2="21" stroke="#334155" stroke-width="2"/>

      <!-- Front Cabin Hood & Windshield -->
      <path d="M17 8h42l2 12H15l2-12z" fill="#0052CC" stroke="#1D4ED8" stroke-width="1.2"/>
      <path d="M18 14h40l1 9H17l1-9z" fill="#BAE6FD" fill-opacity="0.85" stroke="#0284C7" stroke-width="1.2"/>
      
      <!-- Cabin Roof (ZyperGo Blue) -->
      <rect x="17" y="23" width="42" height="20" rx="3" fill="#0052CC" stroke="#1E40AF" stroke-width="1.5"/>
      <rect x="22" y="26" width="32" height="14" rx="2" fill="#1D4ED8"/>

      <!-- Front Tires -->
      <rect x="10" y="16" width="6" height="16" rx="3" fill="#0F172A"/>
      <rect x="60" y="16" width="6" height="16" rx="3" fill="#0F172A"/>

      <!-- Rear Cargo Bed / Loading Tray -->
      <rect x="14" y="45" width="48" height="58" rx="3" fill="#334155" stroke="#1E293B" stroke-width="1.8"/>
      <rect x="17" y="48" width="42" height="52" rx="2" fill="#475569"/>
      
      <!-- Cargo Goods / Boxes Loaded on Bed -->
      <rect x="20" y="51" width="17" height="20" rx="2" fill="#F59E0B" stroke="#B45309" stroke-width="1"/>
      <rect x="39" y="51" width="17" height="15" rx="2" fill="#FB5C00" stroke="#C2410C" stroke-width="1"/>
      <rect x="20" y="73" width="36" height="24" rx="2" fill="#D97706" stroke="#92400E" stroke-width="1"/>
      <line x1="20" y1="85" x2="56" y2="85" stroke="#FFFFFF" stroke-dasharray="3 2" stroke-width="1.2"/>

      <!-- Rear Tires -->
      <rect x="9" y="78" width="6" height="18" rx="3" fill="#0F172A"/>
      <rect x="61" y="78" width="6" height="18" rx="3" fill="#0F172A"/>

      <!-- Rear Bumper & Taillights -->
      <rect x="15" y="103" width="46" height="4" rx="1.5" fill="#0F172A"/>
      <rect x="17" y="103" width="8" height="3" rx="1" fill="#EF4444"/>
      <rect x="51" y="103" width="8" height="3" rx="1" fill="#EF4444"/>
    </svg>
  `,

  // 4. Heavy Truck / Lorry / Container / 14ft / 17ft / 19ft / 22ft / 32ft (Top-Down, 0° North)
  heavy_truck: `
    <svg class="vehicle-topdown-svg" viewBox="0 0 84 130" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Front Heavy Bumper & Bullbar (North) -->
      <rect x="16" y="2" width="52" height="7" rx="3" fill="#0F172A"/>
      <rect x="18" y="3" width="8" height="3" rx="1" fill="#FEF08A"/>
      <rect x="58" y="3" width="8" height="3" rx="1" fill="#FEF08A"/>

      <!-- Front Driver Cab & Sun Visor -->
      <path d="M18 9h48l2 12H16l2-12z" fill="#6D28D9" stroke="#5B21B6" stroke-width="1.5"/>
      <rect x="16" y="11" width="52" height="4" rx="1" fill="#4C1D95"/>

      <!-- Extended Towing Mirrors -->
      <rect x="6" y="16" width="7" height="12" rx="2" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>
      <line x1="13" y1="22" x2="18" y2="22" stroke="#334155" stroke-width="2.5"/>
      <rect x="71" y="16" width="7" height="12" rx="2" fill="#38BDF8" stroke="#0F172A" stroke-width="1.2"/>
      <line x1="66" y1="22" x2="71" y2="22" stroke="#334155" stroke-width="2.5"/>

      <!-- Front Windshield -->
      <path d="M19 15h46l2 10H17l2-10z" fill="#BAE6FD" fill-opacity="0.85" stroke="#0284C7" stroke-width="1.2"/>

      <!-- Driver Cabin Roof & Aerodynamic Deflector -->
      <rect x="18" y="25" width="48" height="22" rx="3" fill="#7C3AED" stroke="#6D28D9" stroke-width="1.5"/>
      <path d="M23 28h38l-2 14H25l-2-14z" fill="#8B5CF6"/>

      <!-- Front Axle Tires -->
      <rect x="9" y="16" width="7" height="18" rx="3" fill="#0F172A"/>
      <rect x="68" y="16" width="7" height="18" rx="3" fill="#0F172A"/>

      <!-- Enclosed Commercial Cargo Container (Long Freight Body) -->
      <rect x="15" y="49" width="54" height="74" rx="3" fill="#EDE9FE" stroke="#5B21B6" stroke-width="2"/>
      
      <!-- Corrugated Container Roof Ribs -->
      <line x1="15" y1="56" x2="69" y2="56" stroke="#C4B5FD" stroke-width="1.5"/>
      <line x1="15" y1="64" x2="69" y2="64" stroke="#C4B5FD" stroke-width="1.5"/>
      <line x1="15" y1="72" x2="69" y2="72" stroke="#C4B5FD" stroke-width="1.5"/>
      <line x1="15" y1="80" x2="69" y2="80" stroke="#C4B5FD" stroke-width="1.5"/>
      <line x1="15" y1="88" x2="69" y2="88" stroke="#C4B5FD" stroke-width="1.5"/>
      <line x1="15" y1="96" x2="69" y2="96" stroke="#C4B5FD" stroke-width="1.5"/>
      <line x1="15" y1="104" x2="69" y2="104" stroke="#C4B5FD" stroke-width="1.5"/>
      <line x1="15" y1="112" x2="69" y2="112" stroke="#C4B5FD" stroke-width="1.5"/>

      <!-- Dual Heavy Rear Axles (Left & Right pairs) -->
      <rect x="7" y="88" width="7" height="16" rx="2.5" fill="#0F172A"/>
      <rect x="7" y="106" width="7" height="16" rx="2.5" fill="#0F172A"/>
      <rect x="70" y="88" width="7" height="16" rx="2.5" fill="#0F172A"/>
      <rect x="70" y="106" width="7" height="16" rx="2.5" fill="#0F172A"/>

      <!-- Rear Heavy Bumper & Hazard Taillights -->
      <rect x="15" y="123" width="54" height="4" rx="1.5" fill="#0F172A"/>
      <rect x="17" y="123" width="10" height="3" rx="1" fill="#EF4444"/>
      <rect x="57" y="123" width="10" height="3" rx="1" fill="#EF4444"/>
      <rect x="29" y="123" width="6" height="3" rx="1" fill="#F59E0B"/>
      <rect x="49" y="123" width="6" height="3" rx="1" fill="#F59E0B"/>
    </svg>
  `
};

/**
 * Normalizes vehicle type string and returns appropriate top-down SVG, styling, and metadata
 */
export const getVehicleConfig = (vehicleType = '') => {
  const norm = String(vehicleType || '').toLowerCase().trim();

  // 1. Heavy Truck / 14ft / 17ft / 19ft / 22ft / 32ft / Lorry / Container
  if (
    norm.includes('14ft') ||
    norm.includes('17ft') ||
    norm.includes('19ft') ||
    norm.includes('22ft') ||
    norm.includes('32ft') ||
    norm.includes('lorry') ||
    norm.includes('heavy') ||
    norm.includes('container')
  ) {
    return {
      category: 'heavy_truck',
      displayName: 'Heavy Truck (Lorry)',
      emoji: '🚚',
      primaryColor: '#7C3AED',
      ringColor: 'rgba(124, 58, 237, 0.45)',
      topDownSvg: TOP_DOWN_VEHICLE_SVGS.heavy_truck
    };
  }

  // 2. Mini Truck / Tata Ace / Pickup 8ft / 9ft / Bolero
  if (
    norm.includes('tata ace') ||
    norm.includes('ace') ||
    norm.includes('pickup') ||
    norm.includes('8ft') ||
    norm.includes('9ft') ||
    norm.includes('bolero') ||
    norm.includes('truck')
  ) {
    return {
      category: 'mini_truck',
      displayName: 'Tata Ace / Pickup',
      emoji: '🛻',
      primaryColor: '#0052CC',
      ringColor: 'rgba(0, 82, 204, 0.45)',
      topDownSvg: TOP_DOWN_VEHICLE_SVGS.mini_truck
    };
  }

  // 3. 3-Wheeler / Auto / Mini 3W
  if (
    norm.includes('3 wheeler') ||
    norm.includes('mini 3w') ||
    norm.includes('3w') ||
    norm.includes('auto') ||
    norm.includes('rickshaw')
  ) {
    return {
      category: 'three_wheeler',
      displayName: '3 Wheeler (Auto)',
      emoji: '🛺',
      primaryColor: '#059669',
      ringColor: 'rgba(16, 185, 129, 0.45)',
      topDownSvg: TOP_DOWN_VEHICLE_SVGS.three_wheeler
    };
  }

  // 4. Bike / Scooter / 2-Wheeler (Default)
  return {
    category: 'bike',
    displayName: 'Bike / Scooter',
    emoji: '🏍️',
    primaryColor: '#FFB703',
    ringColor: 'rgba(255, 183, 3, 0.5)',
    topDownSvg: TOP_DOWN_VEHICLE_SVGS.bike
  };
};

/**
 * Creates pure 2D Top-Down Vehicle Leaflet divIcon meeting exact Production Blueprint:
 * - Pure 2D top-down view facing 0° North (Cabin Up)
 * - Container with transform-origin: center center; display: flex; align-items: center; justify-content: center;
 * - CRITICAL CSS RULE: transition: none !important on rotator (smoothed entirely via 60fps JS math)
 */
export const createTopDownVehicleMarkerIcon = (vehicleType = 'Bike', uniqueId = 'liveVehicle') => {
  const conf = getVehicleConfig(vehicleType);
  const size = 68;
  return L.divIcon({
    className: `live-topdown-marker marker-${conf.category}`,
    html: `
      <div class="vehicle-marker-wrap" style="position: relative; width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center; background: transparent;">
        <!-- Pulsating Radar Ring -->
        <div class="vehicle-radar-pulse" style="
          position: absolute;
          width: 58px;
          height: 58px;
          border-radius: 50%;
          background: ${conf.ringColor};
          pointer-events: none;
        "></div>

        <!-- Dynamic Vehicle Rotator (NO CSS transitions!) -->
        <div class="vehicle-rotator" id="vehicle-rotator-${uniqueId}" style="
          width: 54px;
          height: 54px;
          display: flex;
          align-items: center;
          justify-content: center;
          transform-origin: center center;
          will-change: transform;
          transition: none !important;
        ">
          ${conf.topDownSvg}
        </div>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
};

/**
 * Legacy compatibility wrapper for nearby vehicles
 */
export const createLiveVehicleMarkerIcon = (vehicleType = 'Bike', heading = 0, size = 46) => {
  return createTopDownVehicleMarkerIcon(vehicleType);
};
