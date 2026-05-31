import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../services/supabaseClient";
import { calculateBebaDeliveryFee } from "../utils/pricingMath";
import { formatCedi } from "../utils/formatters";

// Shadcn UI Components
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

// Icons
import {
  MapPin,
  User,
  CircleDollarSign,
  Upload,
  ShieldCheck,
  ArrowRight,
  Loader2,
} from "lucide-react";

const ACCRA_ZONES = [
  "Accra Central",
  "Dansoman",
  "Kaneshie",
  "Mamprobi",
  "Osu",
];

export default function CreateOrder() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successId, setSuccessId] = useState("");

  // 1. Core Form State Parameters
  const [formData, setFormData] = useState({
    customerName: "",
    customerPhone: "",
    itemDescription: "",
    orderType: "courier", // courier, ecommerce, food
    paymentMethod: "cash", // cash, momo

    pickupAddress: "",
    pickupZone: "",
    pickupLat: "",
    pickupLng: "",

    deliveryAddress: "",
    deliveryZone: "",
    deliveryLat: "",
    deliveryLng: "",
  });

  const [screenshotFile, setScreenshotFile] = useState(null);
  const [fileError, setFileError] = useState("");

  // 2. Automated React Pricing Hook Integration
  useEffect(() => {
    async function evaluatePrice() {
      if (
        formData.pickupZone &&
        formData.deliveryZone &&
        formData.pickupLat &&
        formData.pickupLng &&
        formData.deliveryLat &&
        formData.deliveryLng
      ) {
        setPricingLoading(true);
        const pickup = {
          zone: formData.pickupZone,
          coords: { lat: formData.pickupLat, lng: formData.pickupLng },
        };
        const delivery = {
          zone: formData.deliveryZone,
          coords: { lat: formData.deliveryLat, lng: formData.deliveryLng },
        };

        const fee = await calculateBebaDeliveryFee(pickup, delivery);
        setDeliveryFee(fee);
        setPricingLoading(false);
      }
    }

    evaluatePrice();
  }, [
    formData.pickupZone,
    formData.deliveryZone,
    formData.pickupLat,
    formData.pickupLng,
    formData.deliveryLat,
    formData.deliveryLng,
  ]);

  // 3. Frontend 2MB File Guard Validation
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setFileError("");
    setScreenshotFile(null);

    if (!file) return;

    // Check size against 2MB byte limit (2,097,152 bytes)
    if (file.size > 2097152) {
      setFileError("File size violates limits! Upload assets below 2MB.");
      return;
    }

    // Check image extension signatures
    const allowedExtensions = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
    ];
    if (!allowedExtensions.includes(file.type)) {
      setFileError(
        "Invalid file type! Use compressed formats (.jpg, .png, .webp).",
      );
      return;
    }

    setScreenshotFile(file);
  };

  // 4. Secure Submission Pipelines
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    try {
      let uploadedUrl = null;

      // Force asset confirmation upload logic if MoMo channel is verified
      if (formData.paymentMethod === "momo") {
        if (!screenshotFile) {
          throw new Error(
            "A MoMo receipt screenshot is required to verify your transaction.",
          );
        }

        const fileExt = screenshotFile.name.split(".").pop();
        const fileName = `${crypto.randomUUID()}.${fileExt}`;
        const filePath = `${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("momo-receipts")
          .upload(filePath, screenshotFile);

        if (uploadError)
          throw new Error(
            `Storage policy upload failure: ${uploadError.message}`,
          );

        // Construct target asset URL mapping
        const {
          data: { publicUrl },
        } = supabase.storage.from("momo-receipts").getPublicUrl(filePath);
        uploadedUrl = publicUrl;
      }

      // Compile PostGIS spatial data parameters
      const pickupPoint = `POINT(${formData.pickupLng} ${formData.pickupLat})`;
      const deliveryPoint = `POINT(${formData.deliveryLng} ${formData.deliveryLat})`;

      const { data: insertedOrder, error: dbError } = await supabase
        .from("orders")
        .insert([
          {
            customer_name: formData.customerName,
            customer_phone: formData.customerPhone,
            item_description: formData.itemDescription,
            order_type: formData.orderType,
            payment_method: formData.paymentMethod,
            momo_screenshot_url: uploadedUrl,
            pickup_location: pickupPoint,
            delivery_location: deliveryPoint,
            pickup_address: formData.pickupAddress,
            delivery_address: formData.deliveryAddress,
            pickup_zone: formData.pickupZone,
            delivery_zone: formData.deliveryZone,
            delivery_fee: deliveryFee,
            payment_status:
              formData.paymentMethod === "momo" ? "pending" : "pending",
          },
        ])
        .select()
        .single();

      if (dbError) throw dbError;

      setSuccessId(insertedOrder.id);
    } catch (err) {
      setErrorMsg(err.message || "Processing failed. Check input formats.");
    } finally {
      setLoading(false);
    }
  };

  // Helper mock injector to auto-fill fields for development testing
  const injectMockCoords = (type) => {
    if (type === "pickup") {
      setFormData((prev) => ({
        ...prev,
        pickupLat: "5.5560",
        pickupLng: "-0.2050",
        pickupAddress: "Oxford Street, Osu",
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        deliveryLat: "5.5500",
        deliveryLng: "-0.2600",
        deliveryAddress: "Dansoman Keep Fit",
      }));
    }
  };

  if (successId) {
    return (
      <div className="max-w-md mx-auto my-10 px-4">
        <Card className="border-emerald-200 bg-emerald-50/30 shadow-lg text-center p-6">
          <CardHeader>
            <div className="mx-auto bg-emerald-100 text-emerald-800 p-3 rounded-full w-fit mb-2">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <CardTitle className="text-2xl font-bold text-emerald-900">
              Order Placed Successfully!
            </CardTitle>
            <CardDescription>
              Your request has been filed onto our centralized courier system
              ledger.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-700">
              Save your unique Tracking ID string to monitor your package en
              route:
            </p>
            <div className="p-3 bg-white font-mono text-xs select-all border rounded text-slate-800 font-bold break-all">
              {successId}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-2">
            <Button
              onClick={() => navigate(`/track/${successId}`)}
              className="w-full"
            >
              Track Order Live
            </Button>
            <Button
              variant="outline"
              onClick={() => setSuccessId("")}
              className="w-full"
            >
              Book Another Errand
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-2 py-4">
      <Card className="shadow-md border-slate-200">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold tracking-tight">
            Book a Beba Dispatch Run
          </CardTitle>
          <CardDescription>
            Fill out your package specs and routes to instantly calculate
            spatial logistics.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-6">
            {errorMsg && (
              <div className="p-3 text-sm bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
                {errorMsg}
              </div>
            )}

            {/* Section A: Customer Info */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <User className="h-4 w-4" /> Client Parameters
              </h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Customer Name</label>
                  <Input
                    required
                    placeholder="E.g., Kofi Mensah"
                    value={formData.customerName}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        customerName: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Phone Number</label>
                  <Input
                    required
                    type="tel"
                    placeholder="E.g., 0244000000"
                    value={formData.customerPhone}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        customerPhone: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Order Category</label>
                  <Select
                    value={formData.orderType}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, orderType: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="courier">
                        Standard Errand / Courier
                      </SelectItem>
                      <SelectItem value="ecommerce">
                        E-Commerce Package Delivery
                      </SelectItem>
                      <SelectItem value="food">
                        Peak Food Delivery Run
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">
                    Item Description
                  </label>
                  <Input
                    required
                    placeholder="E.g., Box of pastries, documents"
                    value={formData.itemDescription}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        itemDescription: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Section B: Geographics and Coordinates Routing */}
            <div className="space-y-4 border-t pt-4">
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <MapPin className="h-4 w-4" /> Spatial Routing Rules
              </h3>

              {/* Pickup Group */}
              <div className="p-3 bg-slate-50 rounded-lg space-y-3 border border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    🟢 Pickup Anchor
                  </span>
                  <Button
                    type="button"
                    variant="link"
                    className="text-xs h-6 p-0"
                    onClick={() => injectMockCoords("pickup")}
                  >
                    Inject Dev Osu Coords
                  </Button>
                </div>
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-xs text-muted-foreground">
                      Text Address
                    </label>
                    <Input
                      required
                      placeholder="E.g., House Number, Street Name"
                      value={formData.pickupAddress}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          pickupAddress: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">
                      Operational Zone
                    </label>
                    <Select
                      value={formData.pickupZone}
                      onValueChange={(val) =>
                        setFormData((prev) => ({ ...prev, pickupZone: val }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Zone" />
                      </SelectTrigger>
                      <SelectContent>
                        {ACCRA_ZONES.map((z) => (
                          <SelectItem key={z} value={z}>
                            {z}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    required
                    type="number"
                    step="any"
                    placeholder="Pickup Latitude"
                    value={formData.pickupLat}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        pickupLat: e.target.value,
                      }))
                    }
                    className="h-8 text-xs font-mono"
                  />
                  <Input
                    required
                    type="number"
                    step="any"
                    placeholder="Pickup Longitude"
                    value={formData.pickupLng}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        pickupLng: e.target.value,
                      }))
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Delivery Group */}
              <div className="p-3 bg-slate-50 rounded-lg space-y-3 border border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    🔴 Drop-off Anchor
                  </span>
                  <Button
                    type="button"
                    variant="link"
                    className="text-xs h-6 p-0"
                    onClick={() => injectMockCoords("delivery")}
                  >
                    Inject Dev Dansoman Coords
                  </Button>
                </div>
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-xs text-muted-foreground">
                      Text Address
                    </label>
                    <Input
                      required
                      placeholder="E.g., Apartment block, storefront"
                      value={formData.deliveryAddress}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          deliveryAddress: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">
                      Operational Zone
                    </label>
                    <Select
                      value={formData.deliveryZone}
                      onValueChange={(val) =>
                        setFormData((prev) => ({ ...prev, deliveryZone: val }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Zone" />
                      </SelectTrigger>
                      <SelectContent>
                        {ACCRA_ZONES.map((z) => (
                          <SelectItem key={z} value={z}>
                            {z}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    required
                    type="number"
                    step="any"
                    placeholder="Delivery Latitude"
                    value={formData.deliveryLat}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        deliveryLat: e.target.value,
                      }))
                    }
                    className="h-8 text-xs font-mono"
                  />
                  <Input
                    required
                    type="number"
                    step="any"
                    placeholder="Delivery Longitude"
                    value={formData.deliveryLng}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        deliveryLng: e.target.value,
                      }))
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Section C: Financial Billing Options */}
            <div className="space-y-4 border-t pt-4">
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <CircleDollarSign className="h-4 w-4" /> Settlement Operations
              </h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium">
                    Settlement Method
                  </label>
                  <Select
                    value={formData.paymentMethod}
                    onValueChange={(val) =>
                      setFormData((prev) => ({ ...prev, paymentMethod: val }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">
                        Cash on Delivery (CoD)
                      </SelectItem>
                      <SelectItem value="momo">
                        Mobile Money (Prepaid MoMo)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Live Cost Summary Matrix Container */}
                <div className="flex flex-col justify-center p-4 border rounded-xl bg-slate-900 text-white min-h-[76px]">
                  <span className="text-slate-400 text-xs uppercase font-bold tracking-wider">
                    Calculated Route Fee
                  </span>
                  {pricingLoading ? (
                    <span className="text-sm flex items-center gap-1 mt-1 text-slate-300">
                      <Loader2 className="h-3 w-3 animate-spin" /> Querying
                      PostGIS...
                    </span>
                  ) : (
                    <span className="text-2xl font-black mt-0.5 text-emerald-400">
                      {deliveryFee ? formatCedi(deliveryFee) : "GH₵ 0.00"}
                    </span>
                  )}
                </div>
              </div>

              {/* Conditional 2MB Maximum Size Regulated Asset Input */}
              {formData.paymentMethod === "momo" && (
                <div className="p-4 border border-dashed rounded-xl space-y-2 bg-amber-50/20 border-amber-300/60">
                  <div className="flex items-center gap-2 text-sm text-amber-800 font-bold">
                    <Upload className="h-4 w-4" /> Upload MoMo Payment
                    Screenshot (Max 2MB Limit)
                  </div>
                  <Input
                    required={formData.paymentMethod === "momo"}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={handleFileChange}
                    className="bg-white h-10 file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800"
                  />
                  {fileError ? (
                    <p className="text-xs text-rose-600 font-semibold">
                      {fileError}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Accepted: JPEG, PNG, WEBP compressed web files.
                    </p>
                  )}
                </div>
              )}
            </div>
          </CardContent>

          <CardFooter className="border-t pt-4 bg-slate-50/50">
            <Button
              type="submit"
              disabled={loading || fileError || !deliveryFee}
              className="w-full h-12 text-md font-bold shadow-sm"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" /> Storing Core Data
                  Records...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  Commit Delivery Order Run <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
