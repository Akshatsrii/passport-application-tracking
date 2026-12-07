import { NextResponse } from "next/server";
import { findNearbyPoliceStations } from "@/lib/geo/service";
import { withApiHandler } from "@/lib/api/handler";
import { ValidationError } from "@/lib/api/errors";

export const GET = withApiHandler(
  { routeName: "GET /api/geo/police-stations" },
  async (request) => {
    const { searchParams } = new URL(request.url);
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    const city = searchParams.get("city") || "";
    const state = searchParams.get("state") || "";
    const pincode = searchParams.get("pincode") || "";

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      throw new ValidationError("Valid lat and lng query parameters are required");
    }

    const stations = await findNearbyPoliceStations(lat, lng, city, state, pincode);
    return NextResponse.json({ success: true, count: stations.length, data: stations });
  }
);
