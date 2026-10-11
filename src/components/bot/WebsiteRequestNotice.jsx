import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
export default function WebsiteRequestNotice() {
  const { user } = useAuth();
  const { data, error } = useQuery({
    queryKey: ["website-requests", "notice"],
    queryFn: () => base44.entities.WebsiteRequest.filter({ status: "new" }, "-created_date", 100),
    enabled: user?.role === "admin",
    refetchInterval: 30000
  });
  if (user?.role !== "admin") return null;
  return <div className="mb-5 flex flex-wrap justify-between gap-2 rounded-lg border border-gold/30 p-3 text-sm">
    <span>{error ? "Website request count unavailable." : data?.length ? (data.length >= 100 ? "100+" : data.length) + " new website quote request(s)" : "Website quote requests"}</span>
    <Link className="text-gold underline font-medium" to="/website-requests">Open request inbox</Link>
  </div>;
}
