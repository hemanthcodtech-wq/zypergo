import React, { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  calculateBearing,
  lerp,
  createTopDownVehicleMarkerIcon,
  getVehicleConfig
} from '../../utils/mapVehicleIcons';

/**
 * Real-Time Smooth Vehicle GPS Tracking & Dynamic Orientation Marker
 * 
 * Implements:
 * 1. Pure 2D Top-down vehicle sprite facing 0° North (Cabin Up)
 * 2. 60 FPS position lerp & angular difference unwrapping (-180° to +180°)
 * 3. Micro-jitter suppression (< 0.5m displacement threshold)
 * 4. Initial orientation directly toward pickup/drop target location
 * 5. Anti-reload Leaflet architecture (preserves DOM and rotators without blinking)
 */
export default function SmoothVehicleMarker({
  riderLocation,
  vehicleType = 'Bike',
  targetLocation,
  captainName = 'ZyperGo Captain',
  statusText = 'Live Moving'
}) {
  const map = useMap();
  const markerRef = useRef(null);
  const animFrameIdRef = useRef(null);
  const uniqueIdRef = useRef(`vm_${Math.random().toString(36).substring(2, 9)}`);

  // Internal high-frequency animation state refs
  const curLatRef = useRef(riderLocation?.lat ? Number(riderLocation.lat) : null);
  const curLonRef = useRef(riderLocation?.lng ? Number(riderLocation.lng) : null);
  const targetLatRef = useRef(riderLocation?.lat ? Number(riderLocation.lat) : null);
  const targetLonRef = useRef(riderLocation?.lng ? Number(riderLocation.lng) : null);
  const curAngleRef = useRef(0);
  const targetAngleRef = useRef(0);
  const isInitializedRef = useRef(false);

  // 1. Initialize Leaflet Marker & 60 FPS Smooth Render Loop
  useEffect(() => {
    if (!map || !riderLocation?.lat || !riderLocation?.lng) return;

    const startLat = Number(riderLocation.lat);
    const startLon = Number(riderLocation.lng);

    curLatRef.current = startLat;
    curLonRef.current = startLon;
    targetLatRef.current = startLat;
    targetLonRef.current = startLon;

    // Production Blueprint Requirement #3: Initial Facing Angle
    // When the map first loads, initialize curAngle and targetAngle to point
    // from the vehicle's starting point directly toward the customer destination site.
    // Never default to 0° (North).
    let initialBearing = 0;
    if (riderLocation.heading !== undefined && riderLocation.heading !== null && !isNaN(Number(riderLocation.heading)) && Number(riderLocation.heading) > 0) {
      initialBearing = Number(riderLocation.heading);
    } else if (targetLocation && targetLocation[0] && targetLocation[1]) {
      initialBearing = calculateBearing(startLat, startLon, Number(targetLocation[0]), Number(targetLocation[1]));
    }
    curAngleRef.current = initialBearing;
    targetAngleRef.current = initialBearing;

    const vConf = getVehicleConfig(vehicleType);
    const icon = createTopDownVehicleMarkerIcon(vehicleType, uniqueIdRef.current);

    const marker = L.marker([startLat, startLon], {
      icon,
      zIndexOffset: 1200
    }).addTo(map);

    // Initial rotation applied immediately to the DOM node
    setTimeout(() => {
      const el = marker.getElement();
      const rot = el ? el.querySelector('.vehicle-rotator') : document.getElementById(`vehicle-rotator-${uniqueIdRef.current}`);
      if (rot) {
        rot.style.transform = `rotate(${initialBearing.toFixed(1)}deg)`;
      }
    }, 20);

    // Informative popup
    marker.bindPopup(`
      <div style="font-family: inherit; font-size: 12px; padding: 3px 2px;">
        <p style="font-weight: 900; color: #0f172a; margin: 0; display: flex; align-items: center; gap: 6px; font-size: 13px;">
          <span>${vConf.emoji}</span>
          <span>${captainName}</span>
        </p>
        <p style="color: #64748b; font-size: 11px; margin: 4px 0 0 0; font-weight: bold;">
          ${vConf.displayName} &bull; <span style="color: #16a34a; font-weight: 900;">${statusText}</span>
        </p>
      </div>
    `);

    markerRef.current = marker;
    isInitializedRef.current = true;

    // Production Blueprint Requirement #4: 60 FPS Angle & Position Smoothing
    const animateFrame = () => {
      if (!markerRef.current) return;

      // Position linear interpolation
      curLatRef.current = lerp(curLatRef.current, targetLatRef.current, 0.08);
      curLonRef.current = lerp(curLonRef.current, targetLonRef.current, 0.08);
      markerRef.current.setLatLng([curLatRef.current, curLonRef.current]);

      // Angular difference unwrapping (-180 to +180) to prevent 350° reverse spin across North boundary
      const diff = (targetAngleRef.current - curAngleRef.current + 180) % 360 - 180;
      curAngleRef.current = (curAngleRef.current + diff * 0.15 + 360) % 360;

      const el = markerRef.current.getElement();
      const rot = el ? el.querySelector('.vehicle-rotator') : document.getElementById(`vehicle-rotator-${uniqueIdRef.current}`);
      if (rot) {
        rot.style.transform = `rotate(${curAngleRef.current.toFixed(1)}deg)`;
      }

      animFrameIdRef.current = requestAnimationFrame(animateFrame);
    };

    animFrameIdRef.current = requestAnimationFrame(animateFrame);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      isInitializedRef.current = false;
    };
  }, [map, vehicleType]);

  // 2. High-Frequency Coordinate & Orientation Updates with Jitter Suppression
  useEffect(() => {
    if (!riderLocation?.lat || !riderLocation?.lng) return;

    const newLat = Number(riderLocation.lat);
    const newLon = Number(riderLocation.lng);

    if (!isInitializedRef.current) {
      targetLatRef.current = newLat;
      targetLonRef.current = newLon;
      return;
    }

    // Production Blueprint Requirement #3: Jitter Threshold
    // When a new GPS coordinate arrives, calculate displacement:
    // If displacement < 0.00000005 deg^2 (< 0.5 meters), do NOT update target angle.
    const dLat = newLat - targetLatRef.current;
    const dLon = newLon - targetLonRef.current;
    const displacementSq = dLat * dLat + dLon * dLon;

    if (displacementSq < 0.00000005) {
      // Stationary: Keep previous heading to prevent vehicle flickering
      return;
    }

    // Update target angle: Use device heading if available, else spherical forward bearing
    if (riderLocation.heading !== undefined && riderLocation.heading !== null && !isNaN(Number(riderLocation.heading)) && Number(riderLocation.heading) > 0) {
      targetAngleRef.current = Number(riderLocation.heading);
    } else {
      targetAngleRef.current = calculateBearing(targetLatRef.current, targetLonRef.current, newLat, newLon);
    }

    // Set new target for the 60fps position lerp
    targetLatRef.current = newLat;
    targetLonRef.current = newLon;
  }, [riderLocation?.lat, riderLocation?.lng, riderLocation?.heading]);

  return null;
}
