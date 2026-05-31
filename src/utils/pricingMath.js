import { supabase } from "../services/supabaseClient";

// Shared pricing parameters aligned directly with your business policies
export const PRICING_CONFIG = {
  SAME_ZONE_FLAT_RATE: 15.0, // GH₵ 15 for ultra-local neighborhood trips (e.g., Osu to Osu)
  BASE_FLAT_RATE: 25.0, // GH₵ 25 for cross-zone trips up to a baseline distance
  DISTANCE_LIMIT_KM: 5.0, // The baseline limit ceiling (5 Kilometers)
  PER_KM_SURCHARGE: 4.0, // GH₵ 4 for each additional kilometer past the baseline limit
};

/**
 * Calculates delivery costs factoring in local neighborhood matching and PostGIS cross-zone geography.
 * * ..param {Object} pickup - Pickup parameters { zone: string, coords: { lat: number, lng: number } }
 * ..param {Object} delivery - Delivery parameters { zone: string, coords: { lat: number, lng: number } }
 * ..returns {Promise<number|null>} Total calculated cost in GHS or null if estimation fails
 */
export async function calculateBebaDeliveryFee(pickup, delivery) {
  try {
    // 1. Safety Check: Ensure valid structures are passed down
    if (
      !pickup?.zone ||
      !delivery?.zone ||
      !pickup?.coords ||
      !delivery?.coords
    ) {
      console.warn(
        "Pricing parameters incomplete. Waiting for absolute coordinate properties.",
      );
      return null;
    }

    // 2. Zone Matching Layer: If it stays within the same neighborhood, issue local flat pricing instantly
    if (
      pickup.zone.trim().toLowerCase() === delivery.zone.trim().toLowerCase()
    ) {
      return PRICING_CONFIG.SAME_ZONE_FLAT_RATE;
    }

    // 3. Cross-Zone Path: Query your Supabase RPC function for high-performance PostGIS distance parsing
    const { data: distanceKm, error } = await supabase.rpc(
      "calculate_order_distance",
      {
        pickup_lat: parseFloat(pickup.coords.lat),
        pickup_lng: parseFloat(pickup.coords.lng),
        delivery_lat: parseFloat(delivery.coords.lat),
        delivery_lng: parseFloat(delivery.coords.lng),
      },
    );

    if (error) throw error;
    if (distanceKm === null || distanceKm === undefined) return null;

    // 4. Run the dynamic billing calculations based on the parsed mileage
    let finalCalculatedFee = PRICING_CONFIG.BASE_FLAT_RATE;

    if (distanceKm > PRICING_CONFIG.DISTANCE_LIMIT_KM) {
      const overageDistance = distanceKm - PRICING_CONFIG.DISTANCE_LIMIT_KM;
      finalCalculatedFee += overageDistance * PRICING_CONFIG.PER_KM_SURCHARGE;
    }

    // Return mathematically clean monetary values rounded down to standard decimal places
    return Math.round(finalCalculatedFee * 100) / 100;
  } catch (err) {
    console.error("Beba pricing engine computation failed:", err.message);
    return null;
  }
}
