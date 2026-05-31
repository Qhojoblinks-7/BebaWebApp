import { useEffect, useState } from "react";
import { supabase } from "../services/supabaseClient";
import { formatCedi, formatStatus, formatDateTime } from "../utils/formatters";

// Shadcn UI Components
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "../components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";

// Icons
import {
  ExternalLink,
  FileText,
  RefreshCw,
  Loader2,
  CheckCircle2,
  User,
  HelpCircle,
} from "lucide-react";

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [actionLoading, setActionLoading] = useState(null);

  const fetchMasterOrders = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (filterStatus !== "all") {
        query = query.eq("status", filterStatus);
      }

      const { data, error } = await query;
      if (error) throw error;
      setOrders(data || []);
    } catch (err) {
      console.error("Error reading order streams:", err.message);
    } finally {
      setLoading(false);
    }
  };

  // Real-time Postgres pipeline synchronization hook
  useEffect(() => {
    fetchMasterOrders();

    const orderSubscription = supabase
      .channel("admin-dashboard-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          fetchMasterOrders();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(orderSubscription);
    };
  }, [filterStatus]);

  // Handle order workflow transitions
  const updateOrderStatus = async (orderId, newStatus) => {
    setActionLoading(orderId);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: newStatus })
        .eq("id", orderId);

      if (error) throw error;
    } catch (err) {
      alert(`Status modification failed: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Handle instant verification of MoMo receipts
  const verifyMomoPayment = async (orderId) => {
    setActionLoading(`momo-${orderId}`);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ payment_status: "verified" })
        .eq("id", orderId);

      if (error) throw error;
    } catch (err) {
      alert(`Payment verification failed: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Mapless Redirection Link Parser
  const openExternalNavigation = (locationField) => {
    // Regex parsing to separate raw string outputs: "POINT(lng lat)"
    const match = locationField.match(/POINT\(([^ ]+) ([^ ]+)\)/);
    if (match) {
      const lng = match[1];
      const lat = match[2];
      // Generate standard target URLs that automatically activate native mapping packages
      const nativeMapUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
      window.open(nativeMapUrl, "_blank");
    } else {
      alert(
        "Coordinate data format could not be verified for external mapping.",
      );
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto px-2">
      {/* Control Navigation Dashboard Title Block */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">
            Operations Control
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor platform dispatch pipelines and change delivery workflows on
            the fly.
          </p>
        </div>

        {/* Dynamic Filtering Panel */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-[180px] bg-white h-10 border-slate-300">
              <SelectValue placeholder="Filter Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Orders</SelectItem>
              <SelectItem value="pending">Pending Pickup</SelectItem>
              <SelectItem value="picked_up">En Route</SelectItem>
              <SelectItem value="delivered">Delivered</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Button
            onClick={fetchMasterOrders}
            variant="outline"
            size="icon"
            className="h-10 w-10 shrink-0 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="h-[40vh] flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-slate-700" />
          <p className="text-xs text-muted-foreground font-medium">
            Syncing active ledger rows...
          </p>
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed rounded-xl bg-slate-50">
          <HelpCircle className="h-10 w-10 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-600">
            No matching orders found
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Incoming requests populate this space automatically.
          </p>
        </div>
      ) : (
        /* Order Management Cards Grid */
        <div className="grid md:grid-cols-2 gap-4">
          {orders.map((order) => {
            const badge = formatStatus(order.status);
            const isOrderProcessing = actionLoading === order.id;

            return (
              <Card
                key={order.id}
                className="border-slate-200 shadow-sm flex flex-col justify-between overflow-hidden hover:shadow-md transition-shadow"
              >
                {/* Header Information Bar */}
                <CardHeader className="p-4 bg-slate-50 border-b flex flex-row items-start justify-between gap-2 space-y-0">
                  <div className="space-y-1">
                    <span className="text-[10px] bg-slate-200 text-slate-800 font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                      {order.order_type}
                    </span>
                    <div className="text-xs font-mono text-muted-foreground font-semibold truncate max-w-[180px] sm:max-w-[240px]">
                      ID: {order.id.slice(0, 8)}...
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </CardHeader>

                <CardContent className="p-4 space-y-4 text-sm">
                  {/* Customer Spec Lines */}
                  <div className="flex items-start gap-2.5">
                    <User className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-900">
                        {order.customer_name} ({order.customer_phone})
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 font-medium">
                        Spec: {order.item_description}
                      </p>
                    </div>
                  </div>

                  {/* Route Actions Group */}
                  <div className="space-y-2 border-t pt-3">
                    {/* Pickup Address Link */}
                    <div className="flex items-center justify-between gap-2 bg-slate-50/70 p-2 rounded-lg border border-slate-100">
                      <div className="truncate">
                        <span className="text-[10px] block font-bold text-emerald-700 uppercase tracking-tight">
                          🟢 Pickup Address
                        </span>
                        <span className="text-xs font-medium text-slate-800 truncate">
                          {order.pickup_address}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs px-2 shrink-0 text-blue-600 font-bold"
                        onClick={() =>
                          openExternalNavigation(order.pickup_location)
                        }
                      >
                        Map <ExternalLink className="h-3 w-3 ml-1" />
                      </Button>
                    </div>

                    {/* Delivery Address Link */}
                    <div className="flex items-center justify-between gap-2 bg-slate-50/70 p-2 rounded-lg border border-slate-100">
                      <div className="truncate">
                        <span className="text-[10px] block font-bold text-rose-700 uppercase tracking-tight">
                          🔴 Delivery Destination
                        </span>
                        <span className="text-xs font-medium text-slate-800 truncate">
                          {order.delivery_address}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs px-2 shrink-0 text-blue-600 font-bold"
                        onClick={() =>
                          openExternalNavigation(order.delivery_location)
                        }
                      >
                        Map <ExternalLink className="h-3 w-3 ml-1" />
                      </Button>
                    </div>
                  </div>

                  {/* Verification & Financials Subgrid */}
                  <div className="border-t pt-3 flex items-center justify-between text-xs bg-slate-50/30 p-2 rounded-lg">
                    <div>
                      <span className="text-muted-foreground block">
                        Freight Value
                      </span>
                      <span className="font-extrabold text-sm text-slate-900">
                        {formatCedi(order.delivery_fee)}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-muted-foreground block">
                        Settlement Channel
                      </span>
                      <span className="font-bold uppercase text-slate-800 flex items-center justify-end gap-1 mt-0.5">
                        {order.payment_method}
                        {order.payment_method === "momo" && (
                          <span
                            className={`inline-block w-2 h-2 rounded-full ${order.payment_status === "verified" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`}
                          />
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Operational Flow: MoMo Receipt Inspector Overlay */}
                  {order.payment_method === "momo" &&
                    order.momo_screenshot_url && (
                      <div className="flex items-center justify-between p-2 rounded-lg border border-amber-200 bg-amber-50/20">
                        <span className="text-xs font-medium text-amber-900 flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-amber-600" />{" "}
                          Payment Receipt Snapshot
                        </span>
                        <div className="flex items-center gap-1">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs bg-white border-amber-300 text-amber-900 font-semibold hover:bg-amber-100"
                              >
                                Inspect Asset
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md max-w-[92vw]">
                              <DialogHeader>
                                <DialogTitle className="text-md">
                                  Receipt Validation
                                </DialogTitle>
                                <DialogDescription>
                                  Verify transaction numbers before approving
                                  this order.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="overflow-hidden rounded-lg max-h-[60vh] bg-slate-100 flex items-center justify-center border">
                                <img
                                  src={order.momo_screenshot_url}
                                  alt="Mobile Money Proof"
                                  className="w-full h-auto object-contain"
                                />
                              </div>
                            </DialogContent>
                          </Dialog>

                          {order.payment_status !== "verified" && (
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                              disabled={actionLoading === `momo-${order.id}`}
                              onClick={() => verifyMomoPayment(order.id)}
                            >
                              {actionLoading === `momo-${order.id}`
                                ? "..."
                                : "Approve"}
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                </CardContent>

                {/* Workflow Mutation Action Triggers Footer */}
                <CardFooter className="p-3 bg-slate-50 border-t flex items-center justify-end gap-2">
                  {order.status === "pending" && (
                    <Button
                      size="sm"
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-9 shadow-sm"
                      disabled={isOrderProcessing}
                      onClick={() => updateOrderStatus(order.id, "picked_up")}
                    >
                      {isOrderProcessing
                        ? "Updating..."
                        : "Mark as Picked Up / En Route"}
                    </Button>
                  )}
                  {order.status === "picked_up" && (
                    <Button
                      size="sm"
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 shadow-sm"
                      disabled={isOrderProcessing}
                      onClick={() => updateOrderStatus(order.id, "delivered")}
                    >
                      {isOrderProcessing
                        ? "Updating..."
                        : "Confirm Secure Delivery"}
                    </Button>
                  )}
                  {order.status === "delivered" && (
                    <div className="text-xs text-emerald-700 font-bold flex items-center justify-center w-full gap-1 h-9">
                      <CheckCircle2 className="h-4 w-4" /> Order Fulfilled &
                      Closed ({formatDateTime(order.created_at)})
                    </div>
                  )}
                  {order.status === "cancelled" && (
                    <div className="text-xs text-slate-500 font-semibold text-center w-full h-9 flex items-center justify-center">
                      This assignment log was aborted.
                    </div>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
