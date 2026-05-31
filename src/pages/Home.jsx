import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Bike, Search, PlusCircle } from "lucide-react";

export default function Home() {
  const [trackingId, setTrackingId] = useState("");
  const navigate = useNavigate();

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    if (trackingId.trim()) {
      navigate(`/track/${trackingId.trim()}`);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] max-w-4xl mx-auto px-4">
      {/* App Branding Header Section */}
      <div className="text-center space-y-4 mb-10 animate-fade-in">
        <div className="inline-flex p-4 bg-primary text-primary-foreground rounded-full shadow-md mb-2">
          <Bike className="h-10 w-10 animate-pulse" />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl text-slate-900">
          BebaWebApp
        </h1>
        <p className="max-w-md mx-auto text-base text-muted-foreground sm:text-lg">
          Reliable, ultra-fast bicycle courier and dispatch services across
          Accra's major hubs.
        </p>
      </div>

      {/* Main Grid Options */}
      <div className="grid md:grid-cols-2 gap-6 w-full max-w-2xl">
        {/* Module A: Send a Package (Intake) */}
        <Card className="flex flex-col justify-between border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl font-bold">
              <PlusCircle className="h-5 w-5 text-emerald-600" />
              Request Delivery
            </CardTitle>
            <CardDescription>
              Book an intra-zone or cross-zone bicycle errand instantly. Get
              transparent, dynamic pricing.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              • Serving Kaneshie, Osu, Dansoman, Mamprobi, and Accra Central.
            </p>
            <p>• Seamless Mobile Money or Cash on Delivery options.</p>
          </CardContent>
          <CardFooter>
            <Button
              onClick={() => navigate("/order")}
              className="w-full h-11 text-sm font-semibold"
            >
              Book Delivery Now
            </Button>
          </CardFooter>
        </Card>

        {/* Module B: Track a Package */}
        <Card className="flex flex-col justify-between border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl font-bold">
              <Search className="h-5 w-5 text-blue-600" />
              Track Package
            </CardTitle>
            <CardDescription>
              Check up on an ongoing shipment, calculate real-time rider
              distance, and review batch sequences.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTrackSubmit} className="space-y-3">
              <Input
                type="text"
                placeholder="Enter your unique Order ID..."
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value)}
                className="h-11 border-slate-300"
              />
              <Button
                type="submit"
                variant="secondary"
                className="w-full h-11 text-sm font-semibold border"
                disabled={!trackingId.trim()}
              >
                Track Status
              </Button>
            </form>
          </CardContent>
          <CardFooter className="text-xs text-center text-muted-foreground justify-center">
            Provide the ID string generated during booking.
          </CardFooter>
        </Card>
      </div>

      {/* Operational Disclaimer Note Footer */}
      <div className="mt-12 text-center text-xs text-muted-foreground border-t border-slate-200 pt-4 w-full max-w-md">
        BebaWebApp handles local courier distribution. Admin sessions are
        guarded via secure encryption rules.
      </div>
    </div>
  );
}
