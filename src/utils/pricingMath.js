import { supabase } from '../services/supabaseClient';

const ZONE_CONFIG = {
  SAME_ZONE_FLAT_RATE: 15.00,  // Local deliveries entirely within Osu, Dansoman, etc.
  BASE_FLAT_RATE: 25.00,       // Inter-zone flat rate for distances under 5km
  DISTANCE_LIMIT_KM: 5.0,      // Threshold before variable rates accumulate
  PER_KM_SURCHARGE: 4.00       // Added fee per km beyond the threshold
};

/**
 * Calculates delivery costs factoring in neighborhood zones and PostGIS coordinate distances
 */
export async function calculateBebaDeliveryFee(pickup, delivery) {
  // 1. Verify if both pickup and delivery are in the same local neighborhood
  if (pickup.zone.toLowerCase() === delivery.zone.toLowerCase()) {
    return ZONE_CONFIG.SAME_ZONE_FLAT_RATE;
  }

  // 2. Query Supabase RPC for cross-zone geographical straight-line distance
  const { data: distanceKm, error } = await supabase.rpc('calculate_order_distance', {
    pickup_lat: pickup.coords.lat,
    pickup_lng: pickup.coords.lng,
    delivery_lat: delivery.coords.lat,
    delivery_lng: delivery.coords.lng
  });

  if (error) {
    console.error('PostGIS parsing error:', error);
    return null;
  }

  // 3. Compute dynamic pricing curve based on the distance threshold
  let finalCalculatedFee = ZONE_CONFIG.BASE_FLAT_RATE;

  if (distanceKm > ZONE_CONFIG.DISTANCE_LIMIT_KM) {
    const overageDistance = distanceKm - ZONE_CONFIG.DISTANCE_LIMIT_KM;
    finalCalculatedFee += overageDistance * ZONE_CONFIG.PER_KM_SURCHARGE;
  }

  // Standard monetary rounding format
  return Math.round(finalCalculatedFee * 100) / 100;
}