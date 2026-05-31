import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabaseClient';
import { formatCedi, formatStatus, formatDateTime } from '../utils/formatters';

// Shadcn UI Components
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/card';

// Icons
import { Bike, Clock, Loader2, RefreshCw, ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function TrackOrder() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Decoupled clean data states
  const [orderCore, setOrderCore] = useState(null);
  const [metrics, setMetrics] = useState({
    status: 'pending',
    isOnline: false,
    stopsRemaining: 0,
    riderDistanceKm: null
  });

  const fetchTrackingMetrics = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg('');

    try {
      // 1. Fetch static master order metadata records
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .select('id, customer_name, item_description, pickup_address, delivery_address, delivery_fee, created_at, pickup_eta')
        .eq('id', orderId)
        .maybeSingle();

      if (orderErr) throw orderErr;
      if (!order) {
        setErrorMsg('Invalid reference key string! No active order entry correlates with this identifier.');
        return;
      }
      setOrderCore(order);

      // 2. Query Postgres RPC for realtime batch allocations and PostGIS linear proximity matrix
      const { data: rpcMetrics, error: rpcErr } = await supabase
        .rpc('get_batched_order_status', { target_order_id: orderId });

      if (rpcErr) throw rpcErr;

      if (rpcMetrics && rpcMetrics.length > 0) {
        const dataPayload = rpcMetrics[0];
        setMetrics({
          status: dataPayload.order_status,
          isOnline: dataPayload.is_rider_online,
          stopsRemaining: parseInt(dataPayload.stops_remaining, 10) || 0,
          riderDistanceKm: dataPayload.rider_distance_km !== null ? parseFloat(dataPayload.rider_distance_km) : null
        });
      }
    } catch (err) {
      console.error('Tracking operational pipeline crash:', err.message);
      setErrorMsg('Failed to establish connection to tracking data vectors.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Automated pull down invocation mount wrapper
  useEffect(() => {
    if (orderId) {
      fetchTrackingMetrics();

      // Setup polling listener targeting core order table alterations to update statuses instantly
      const realtimeChannel = supabase
        .channel(`order-track-${orderId}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` }, () => {
          fetchTrackingMetrics(true);
        })
        .subscribe();

      return () => {
        supabase.removeChannel(realtimeChannel);
      };
    }
  }, [orderId]);

  if (loading) {
    return (
      <div className="h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground">Parsing spatial matrices and queue streams...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="max-w-md mx-auto my-10 px-4">
        <Card className="border-rose-200 bg-rose-50/20 text-center p-4 shadow-sm">
          <CardHeader>
            <AlertCircle className="h-10 w-10 text-rose-600 mx-auto mb-2" />
            <CardTitle className="text-xl font-bold text-rose-900">Tracking Request Denied</CardTitle>
            <CardDescription>{errorMsg}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button onClick={() => navigate('/')} variant="outline" className="w-full">
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to Home Hub
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const badgeConfig = formatStatus(metrics.status);

  return (
    <div className="max-w-xl mx-auto px-2 py-4 space-y-4">
      {/* Top Header Control Bar */}
      <div className="flex items-center justify-between">
        <Button onClick={() => navigate('/')} variant="ghost" size="sm" className="text-slate-600">
          <ArrowLeft className="h-4 w-4 mr-1" /> Home
        </Button>
        <Button onClick={() => fetchTrackingMetrics(true)} variant="outline" size="sm" disabled={refreshing} className="h-8">
          <RefreshCw className={`h-3 w-3 mr-1.5 ${refreshing ? 'animate-spin' : ''}`} /> 
          {refreshing ? "Refreshing..." : "Sync Status"}
        </Button>
      </div>

      {/* Main Track Presentation Interface Layer */}
      <Card className="shadow-md border-slate-200 overflow-hidden">
        <div className="bg-slate-900 text-white p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Consignment Identifier</span>
            <h2 className="text-xs font-mono font-bold break-all text-slate-200 mt-0.5">{orderCore?.id}</h2>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold border whitespace-nowrap ${badgeConfig.className}`}>
            {badgeConfig.label}
          </span>
        </div>

        <CardContent className="p-6 space-y-6">
          {/* Proximity Readout Dashboard */}
          {metrics.status !== 'delivered' && metrics.status !== 'cancelled' && (
            <div className="p-4 rounded-xl border flex items-center justify-between bg-slate-50/50">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Bike className="h-3.5 w-3.5 text-slate-500" /> Courier Proximity
                </span>
                <p className="text-xl font-black text-slate-900">
                  {!metrics.isOnline ? (
                    <span className="text-sm font-medium text-amber-600">Offline (Awaiting Shift Window)</span>
                  ) : metrics.riderDistanceKm !== null ? (
                    `${metrics.riderDistanceKm.toFixed(2)} km away`
                  ) : (
                    <span className="text-sm font-medium text-slate-500">Calculating vector coords...</span>
                  )}
                </p>
              </div>

              {/* Sequential Queue Warning Indicator */}
              {metrics.isOnline && metrics.stopsRemaining > 0 && (
                <div className="text-right border-l pl-4 border-slate-200">
                  <span className="text-xs text-amber-700 font-bold bg-amber-50 px-2 py-1 rounded-md border border-amber-200 flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {metrics.stopsRemaining} stops ahead
                  </span>
                  <p className="text-[10px] text-muted-foreground mt-1">Batched distribution active</p>
                </div>
              )}
            </div>
          )}

          {/* Route Milestones List */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Logistics Milestones</h3>
            
            <div className="relative border-l-2 border-slate-200 pl-5 ml-2.5 space-y-6 text-sm">
              {/* Pickup Point Anchor */}
              <div className="relative">
                <span className="absolute -left-[27px] top-0 bg-white rounded-full p-0.5 border-2 border-emerald-600">
                  <span className="block h-2 w-2 bg-emerald-600 rounded-full" />
                </span>
                <p className="font-bold text-xs text-slate-500 uppercase tracking-tight">Package Origin Point</p>
                <p className="font-medium text-slate-800 mt-0.5">{orderCore?.pickup_address}</p>
                {orderCore?.pickup_eta && metrics.status === 'pending' && (
                  <p className="text-xs text-amber-700 font-medium mt-0.5">Est. Departure Buffer: {orderCore.pickup_eta}</p>
                )}
              </div>

              {/* Destination Drop Point Anchor */}
              <div className="relative">
                <span className="absolute -left-[27px] top-0 bg-white rounded-full p-0.5 border-2 border-rose-600">
                  <span className="block h-2 w-2 bg-rose-600 rounded-full" />
                </span>
                <p className="font-bold text-xs text-slate-500 uppercase tracking-tight">Consignee Target Terminal</p>
                <p className="font-medium text-slate-800 mt-0.5">{orderCore?.delivery_address}</p>
              </div>
            </div>
          </div>

          {/* Brief Manifest Review Grid */}
          <div className="border-t pt-4 grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-muted-foreground block">Customer Designation</span>
              <span className="font-semibold text-slate-800">{orderCore?.customer_name}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Package Core Spec</span>
              <span className="font-semibold text-slate-800">{orderCore?.item_description}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Filing Timestamp</span>
              <span className="font-semibold text-slate-800">{formatDateTime(orderCore?.created_at)}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Settled Freight Cost</span>
              <span className="font-bold text-emerald-600">{formatCedi(orderCore?.delivery_fee)}</span>
            </div>
          </div>
        </CardContent>

        {metrics.status === 'delivered' && (
          <CardFooter className="bg-emerald-50 text-emerald-800 border-t border-emerald-100 flex items-center justify-center gap-2 py-3 text-xs font-bold">
            <CheckCircle2 className="h-4 w-4" /> This consignment file is marked closed and fully executed.
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
