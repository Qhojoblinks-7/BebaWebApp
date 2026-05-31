import { useEffect, useState } from "react";
import { supabase } from "../services/supabaseClient";

/**
 * Custom React hook to stream the rider's physical device coordinates
 * straight into the Supabase database in real-time.
 * * ..param {boolean} isOnline - Toggles active background tracking loops
 * ..returns {Object|null} Current latitude and longitude coordinates
 */
export function useRiderLocation(isOnline) {
  const [coords, setCoords] = useState(null);

  useEffect(() => {
    let watchId = null;

    // Core worker function to sync hardware data with our database infrastructure
    async function syncLocationWithDatabase(position) {
      const { latitude, longitude } = position.coords;
      setCoords({ lat: latitude, lng: longitude });

      try {
        // Run an upsert call against row ID 1 to maintain our single-rider operational model
        const { error } = await supabase.from("rider_status").upsert({
          id: 1,
          is_online: true,
          current_location: `POINT(${longitude} ${latitude})`,
          updated_at: new Date().toISOString(),
        });

        if (error) throw error;
      } catch (err) {
        console.error("Failed to sync location to database:", err.message);
      }
    }

    if (isOnline) {
      if ("geolocation" in navigator) {
        // Hook into native browser web API positioning hardware
        watchId = navigator.geolocation.watchPosition(
          syncLocationWithDatabase,
          (err) => console.error("Hardware GPS tracking error:", err.message),
          {
            enableHighAccuracy: true, // Forces precise GPS tracking instead of rough cellular tower estimates
            timeout: 15000, // Drops dead search attempts after 15 seconds
            maximumAge: 60000, // Allows cached lookups within a 60-second window to conserve battery life
          },
        );
      } else {
        console.error(
          "Geolocation services are completely missing from this browser client.",
        );
      }
    } else {
      // Clean-up transition when going off shift
      const setOffline = async () => {
        await supabase
          .from("rider_status")
          .upsert({
            id: 1,
            is_online: false,
            updated_at: new Date().toISOString(),
          });
      };
      setOffline();
    }

    // Standard teardown logic to stop the GPS receiver when components unmount
    return () => {
      if (watchId) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isOnline]);

  return coords;
}
