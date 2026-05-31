import { useState, useEffect } from "react";
import { supabase } from "../services/supabaseClient";
import { useRiderLocation } from "../hooks/useRiderLocation";

// Shadcn UI Components
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";

// Icons
import {
  Power,
  ShieldCheck,
  Flame,
  Utensils,
  Loader2,
  Clock,
} from "lucide-react";

export default function ShiftPanel() {
  const [isOnline, setIsOnline] = useState(false);
  const [foodMode, setFoodMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  // 1. Initialize our background GPS tracking hook stream
  const activeLiveCoords = useRiderLocation(isOnline);

  // 2. Fetch active operational state matrices on mount
  useEffect(() => {
    async function fetchCurrentRiderState() {
      try {
        const { data, error } = await supabase
          .from("rider_status")
          .select("is_online, food_delivery_mode")
          .eq("id", 1)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          setIsOnline(data.is_online);
          setFoodMode(data.food_delivery_mode);
        }
      } catch (err) {
        console.error("Failed to sync tracking state parameters:", err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchCurrentRiderState();
  }, []);

  // 3. Toggle main shift tracking online status
  const toggleShiftStatus = async () => {
    setUpdating(true);
    const targetState = !isOnline;

    try {
      // Opting for state updates; hook handles continuous telemetry upserts natively when true
      const { error } = await supabase.from("rider_status").upsert({
        id: 1,
        is_online: targetState,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;
      setIsOnline(targetState);
    } catch (err) {
      alert(`Shift state transition rejected: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  // 4. Toggle Food Delivery Mode constraint restrictions
  const toggleFoodMode = async () => {
    setUpdating(true);
    const targetFoodMode = !foodMode;

    try {
      const { error } = await supabase.from("rider_status").upsert({
        id: 1,
        food_delivery_mode: targetFoodMode,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;
      setFoodMode(targetFoodMode);
    } catch (err) {
      alert(`Food mode state transition rejected: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-2">
        <Loader2 className="h-8 w-8 animate-spin text-slate-800" />
        <p className="text-xs text-muted-foreground">
          Syncing active system shifts...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-2 py-4 space-y-4">
      {/* Module 1: Main GPS Telemetry Connection Control */}
      <Card
        className={`border-slate-200 shadow-md transition-all duration-300 ${isOnline ? "ring-2 ring-emerald-500 bg-emerald-50/5" : "bg-white"}`}
      >
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-black tracking-tight text-slate-900">
              Shift Telemetry Link
            </CardTitle>
            <span
              className={`h-2.5 w-2.5 rounded-full ${isOnline ? "bg-emerald-500 animate-ping" : "bg-slate-300"}`}
            />
          </div>
          <CardDescription>
            Toggling this switches your system presence and initiates background
            coordinate updates to tracking clients.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <Button
            onClick={toggleShiftStatus}
            disabled={updating}
            variant={isOnline ? "destructive" : "default"}
            className="w-full h-14 text-md font-bold transition-transform active:scale-[0.99] shadow-sm flex items-center justify-center gap-2"
          >
            <Power className="h-5 w-5" />
            {isOnline
              ? "Terminate Active Shift (Go Offline)"
              : "Initialize Shift System (Go Online)"}
          </Button>

          {/* Core Hardware Metrics Display Overlay */}
          {isOnline && (
            <div className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs space-y-1 shadow-inner border border-slate-800 animate-fade-in">
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold mb-1">
                <ShieldCheck className="h-3.5 w-3.5" /> High-Accuracy GPS Stream
                Active
              </div>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Latitude Vector:</span>
                <span>
                  {activeLiveCoords?.lat
                    ? activeLiveCoords.lat.toFixed(6)
                    : "Locking satellites..."}
                </span>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Longitude Vector:</span>
                <span>
                  {activeLiveCoords?.lng
                    ? activeLiveCoords.lng.toFixed(6)
                    : "Locking satellites..."}
                </span>
              </p>
            </div>
          )}
        </CardContent>
        <CardFooter className="text-[11px] text-muted-foreground text-center justify-center border-t py-2 bg-slate-50/50">
          Hardware queries are optimized to mitigate device battery drainage
          parameters.
        </CardFooter>
      </Card>

      {/* Module 2: Schedule & Shift Protection Layer (Food Mode Lockout) */}
      <Card
        className={`border-slate-200 shadow-md transition-all duration-300 ${foodMode ? "ring-2 ring-amber-500 bg-amber-50/5" : "bg-white"}`}
      >
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div
              className={`p-2 rounded-lg ${foodMode ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-500"}`}
            >
              <Utensils className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-md font-bold">
                Food Mode Constraints
              </CardTitle>
              <CardDescription className="text-xs">
                Manage urgent time-sensitive food request options.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          <p className="text-slate-600 leading-relaxed">
            Activating this button tells the intake router to process premium
            time-sensitive orders. When deactivated, clients are restricted to
            scheduling standard parcel operations for evening slots,
            safeguarding your studies.
          </p>

          <Button
            onClick={toggleFoodMode}
            disabled={updating}
            variant={foodMode ? "amber" : "outline"}
            className={`w-full h-11 text-xs font-bold border transition-colors ${
              foodMode
                ? "bg-amber-500 hover:bg-amber-600 text-white border-transparent"
                : "bg-white hover:bg-slate-50 text-slate-800 border-slate-300"
            }`}
          >
            <Flame
              className={`h-4 w-4 mr-1.5 ${foodMode ? "animate-bounce" : ""}`}
            />
            {foodMode
              ? "Food Delivery Windows Active (Premium Mode)"
              : "Standard Logistics Mode Enforced"}
          </Button>
        </CardContent>

        <CardFooter className="text-[10px] text-amber-800 bg-amber-50/40 border-t py-2 font-medium px-4 flex items-center gap-1">
          <Clock className="h-3 w-3 shrink-0 text-amber-600" /> Keep active
          strictly during your targeted noon delivery shifts.
        </CardFooter>
      </Card>
    </div>
  );
}
