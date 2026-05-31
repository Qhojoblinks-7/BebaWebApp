import { useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient';
import { formatCedi } from '../utils/formatters';

// Shadcn UI Components
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/card';

// Icons
import { Layers, Plus, Trash2, Save, MoveUp, MoveDown, Loader2, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function Batches() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unassignedOrders, setUnassignedOrders] = useState([]);
  const [selectedBatchOrders, setSelectedBatchOrders] = useState([]);
  const [notification, setNotification] = useState({ type: '', msg: '' });

  // 1. Fetch available pending orders that do not belong to a batch yet
  const fetchAvailableOrders = async () => {
    setLoading(true);
    setNotification({ type: '', msg: '' });
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('id, customer_name, pickup_zone, delivery_zone, item_description, delivery_fee, status')
        .eq('status', 'pending')
        .is('batch_id', null)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setUnassignedOrders(data || []);
    } catch (err) {
      console.error('Error fetching unassigned pool rows:', err.message);
      setNotification({ type: 'error', msg: 'Failed to synchronize unassigned pipeline pool rows.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailableOrders();
  }, []);

  // 2. Add an order from the available pool into the staging batch line
  const addOrderToStagingBatch = (order) => {
    setUnassignedOrders(prev => prev.filter(item => item.id !== order.id));
    setSelectedBatchOrders(prev => [...prev, order]);
  };

  // 3. Remove an order from the staging batch and return it to the available pool
  const removeOrderFromStagingBatch = (order) => {
    setSelectedBatchOrders(prev => prev.filter(item => item.id !== order.id));
    setUnassignedOrders(prev => [...prev, order].sort((a, b) => a.created_at - b.created_at));
  };

  // 4. Adjust order item priorities inside the batch array list
  const shiftOrderSequencePosition = (index, shiftDirection) => {
    const adjustedIndex = index + shiftDirection;
    if (adjustedIndex < 0 || adjustedIndex >= selectedBatchOrders.length) return;

    const reorderedList = [...selectedBatchOrders];
    const targetElement = reorderedList[index];
    reorderedList[index] = reorderedList[adjustedIndex];
    reorderedList[adjustedIndex] = targetElement;
    
    setSelectedBatchOrders(reorderedList);
  };

  // 5. Commit batch staging states straight into the database transaction channels
  const saveStagingBatchToLedger = async () => {
    if (selectedBatchOrders.length === 0) return;
    
    setSaving(true);
    setNotification({ type: '', msg: '' });

    try {
      // Step A: Instantiate a centralized parent batch record
      const { data: parentBatch, error: parentError } = await supabase
        .from('batches')
        .insert([{ created_at: new Date().toISOString(), is_active: true }])
        .select()
        .single();

      if (parentError) throw parentError;

      // Step B: Update and tie child order rows to the newly assigned parent batch context
      const updatesPipeline = selectedBatchOrders.map((order, arrayIndex) => {
        return supabase
          .from('orders')
          .update({
            batch_id: parentBatch.id,
            batch_sequence_position: arrayIndex + 1 // Maintain ordered positioning signatures
          })
          .eq('id', order.id);
      });

      const responses = await Promise.all(updatesPipeline);
      const executionFailure = responses.find(res => res.error);
      if (executionFailure) throw executionFailure.error;

      setNotification({ type: 'success', msg: `Batch record successfully grouped! ${selectedBatchOrders.length} routes chained.` });
      setSelectedBatchOrders([]);
      fetchAvailableOrders();
    } catch (err) {
      console.error('Batch serialization database rejection:', err.message);
      setNotification({ type: 'error', msg: `Serialization aborted: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto px-2">
      {/* Dynamic Header Block Context */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">Route Batching Console</h1>
          <p className="text-sm text-muted-foreground">Bundle multiple courier runs into chronological sequence arrays to maximize tracking accuracy.</p>
        </div>
        <Button onClick={fetchAvailableOrders} variant="outline" size="sm" className="bg-white border-slate-300 gap-1.5 h-9" disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Sync Pools
        </Button>
      </div>

      {/* User Actions Status Notification Feed Alert Banner */}
      {notification.msg && (
        <div className={`p-4 rounded-xl border flex items-center gap-2 text-sm font-medium ${
          notification.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          {notification.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{notification.msg}</span>
        </div>
      )}

      {/* Main Double Dashboard Layout Column Split Panel Grid */}
      <div className="grid md:grid-cols-2 gap-6 items-start">
        
        {/* Workspace Column Left: Unassigned Incoming Pipeline Feed Pool */}
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="p-4 border-b">
            <CardTitle className="text-md font-bold flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-600" /> Unassigned Consignments Pool
            </CardTitle>
            <CardDescription className="text-xs">Pending items awaiting sequential route grouping allocations.</CardDescription>
          </CardHeader>

          <CardContent className="p-4 space-y-3 min-h-[40vh] max-h-[60vh] overflow-y-auto">
            {loading ? (
              <div className="h-[30vh] flex flex-col items-center justify-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                <span className="text-xs text-muted-foreground">Reading unassigned entries...</span>
              </div>
            ) : unassignedOrders.length === 0 ? (
              <div className="text-center py-12 text-xs text-muted-foreground border border-dashed rounded-lg bg-slate-50">
                No unassigned pending entries found in the pipeline.
              </div>
            ) : (
              unassignedOrders.map((order) => (
                <div key={order.id} className="p-3 border rounded-xl flex items-center justify-between gap-4 bg-slate-50/60 hover:bg-slate-50 border-slate-200 transition-colors">
                  <div className="truncate text-xs space-y-0.5">
                    <p className="font-bold text-slate-900 truncate">{order.customer_name}</p>
                    <p className="text-muted-foreground font-medium truncate">Spec: {order.item_description}</p>
                    <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-tight flex items-center gap-1">
                      <span>{order.pickup_zone}</span> ➔ <span>{order.delivery_zone}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-slate-800 text-xs">{formatCedi(order.delivery_fee)}</span>
                    <Button size="icon" variant="outline" className="h-7 w-7 bg-white rounded-md text-blue-600 border-blue-200 hover:bg-blue-50" onClick={() => addOrderToStagingBatch(order)}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Workspace Column Right: Sequence Staging Array Setup Container */}
        <Card className={`border-slate-200 shadow-sm transition-all ${selectedBatchOrders.length > 0 ? 'ring-2 ring-blue-500 bg-white' : 'bg-slate-50/40'}`}>
          <CardHeader className="p-4 border-b bg-slate-50/50">
            <CardTitle className="text-md font-bold flex items-center gap-2">
              <Save className="h-4 w-4 text-emerald-600" /> Chronological Batch Staging
            </CardTitle>
            <CardDescription className="text-xs">Arrange items in order. The top item represents the primary immediate destination point.</CardDescription>
          </CardHeader>

          <CardContent className="p-4 space-y-3 min-h-[40vh] max-h-[60vh] overflow-y-auto">
            {selectedBatchOrders.length === 0 ? (
              <div className="text-center py-12 text-xs text-muted-foreground border-2 border-dashed rounded-lg bg-white">
                Staging empty. Click the plus buttons on the left pool panel to construct a distribution batch sequence.
              </div>
            ) : (
              selectedBatchOrders.map((order, arrayIndex) => (
                <div key={order.id} className="p-3 border rounded-xl flex items-center justify-between gap-3 bg-white border-slate-200 shadow-sm relative">
                  {/* Visual Ordered Sequence Digit Badge */}
                  <div className="absolute -left-2 -top-2 bg-slate-900 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black font-mono shadow-sm">
                    {arrayIndex + 1}
                  </div>

                  <div className="truncate text-xs space-y-0.5 pl-2">
                    <p className="font-bold text-slate-900 truncate">{order.customer_name}</p>
                    <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-tight">
                      {order.pickup_zone} ➔ {order.delivery_zone}
                    </p>
                  </div>

                  {/* Ordering Sequence Positioning Mutators Panel Controllers */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex flex-col gap-1">
                      <Button size="icon" variant="ghost" className="h-5 w-5 rounded p-0 border bg-slate-50" disabled={arrayIndex === 0} onClick={() => shiftOrderSequencePosition(arrayIndex, -1)}>
                        <MoveUp className="h-3 w-3 text-slate-600" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-5 w-5 rounded p-0 border bg-slate-50" disabled={arrayIndex === selectedBatchOrders.length - 1} onClick={() => shiftOrderSequencePosition(arrayIndex, 1)}>
                        <MoveDown className="h-3 w-3 text-slate-600" />
                      </Button>
                    </div>

                    <Button size="icon" variant="ghost" className="h-7 w-7 rounded-md text-rose-600 border border-rose-100 bg-rose-50/40 hover:bg-rose-50" onClick={() => removeOrderFromStagingBatch(order)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>

          {/* Staging Footer Save Actions Core Controls Bar Container */}
          <CardFooter className="p-3 border-t bg-slate-50/50 flex items-center justify-end">
            <Button className="w-full sm:w-auto font-bold text-xs h-9 shadow-sm bg-emerald-600 hover:bg-emerald-700 text-white" disabled={selectedBatchOrders.length === 0 || saving} onClick={saveStagingBatchToLedger}>
              {saving ? (
                <span className="flex items-center gap-1"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Storing Group Chains...</span>
              ) : (
                <span className="flex items-center gap-1"><Save className="h-3.5 w-3.5" /> Serialize and Deploy Active Batch</span>
              )}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
