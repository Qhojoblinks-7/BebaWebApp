import { useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient';

export function useRiderLocation(isOnline) {
  const [coords, setCoords] = useState(null);

  useEffect(() => {
    let watchId = null;

    async function syncLocation(position) {
      const { latitude, longitude } = position.coords;
      setCoords({ lat: latitude, lng: longitude });

      // Upsert directly into your single-row tracking table
      await supabase.from('rider_status').upsert({
        id: 1,
        is_online: true,
        current_location: `POINT(${longitude} ${latitude})`,
        updated_at: new Date().toISOString()
      });
    }

    if (isOnline) {
      if ('geolocation' in navigator) {
        watchId = navigator.geolocation.watchPosition(
          syncLocation,
          (err) => console.error('GPS tracking failed:', err),
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 } // Balanced parameters to save battery
        );
      }
    } else {
      // Offline transition cleanup
      supabase.from('rider_status').upsert({ id: 1, is_online: false });
    }

    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, [isOnline]);

  return coords;
}