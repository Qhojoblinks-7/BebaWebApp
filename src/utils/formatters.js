/**
 * Formats a raw number into a clean Ghanaian Cedi (GH₵) currency string.
 * Uses standard decimal structures for financial accuracy.
 *
 * ..param {number|string} amount - The numeric value to format
 * ..returns {string} Formatted currency text (e.g., GH₵ 25.50)
 */
export function formatCedi(amount) {
  const numericAmount =
    typeof amount === "string" ? parseFloat(amount) : amount;

  if (
    isNaN(numericAmount) ||
    numericAmount === null ||
    numericAmount === undefined
  ) {
    return "GH₵ 0.00";
  }

  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(numericAmount)
    .replace("GHS", "GH₵")
    .trim();
}

/**
 * Cleanly formats database timestamps into highly legible Ghanaian time expressions.
 * Perfect for quick tracking reads on your bike dashboard.
 *
 * ..param {string|Date} timestamp - ISO date string from Supabase
 * ..returns {string} Clean date/time text (e.g., "Today at 2:15 PM" or "30 May, 1:30 PM")
 */
export function formatDateTime(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);

  const timeOptions = { hour: "numeric", minute: "2-digit", hour12: true };
  const formattedTime = date.toLocaleTimeString("en-GH", timeOptions);

  const today = new Date();
  const isToday =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();

  if (isToday) {
    return `Today at ${formattedTime}`;
  }

  const dateOptions = { day: "numeric", month: "short" };
  const formattedDate = date.toLocaleDateString("en-GH", dateOptions);

  return `${formattedDate}, ${formattedTime}`;
}

/**
 * Maps raw database order status strings to display text and design color configurations.
 * Integrates perfectly with Shadcn Badge utility parameters.
 *
 * ..param {string} status - Database check status ('pending', 'picked_up', 'delivered', 'cancelled')
 * ..returns {Object} Display label text along with tailwind border, background, and text utility classes
 */
export function formatStatus(status) {
  const normalized = status?.toLowerCase() || "pending";

  const statusMap = {
    pending: {
      label: "Pending Pickup",
      className:
        "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900",
    },
    picked_up: {
      label: "En Route",
      className:
        "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900",
    },
    delivered: {
      label: "Delivered",
      className:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900",
    },
    cancelled: {
      label: "Cancelled",
      className:
        "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900",
    },
  };

  return (
    statusMap[normalized] || {
      label: status,
      className: "bg-slate-100 text-slate-700 border-slate-200",
    }
  );
}
