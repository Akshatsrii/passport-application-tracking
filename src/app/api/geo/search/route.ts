import { NextResponse } from "next/server";
import { searchPlaces, reverseGeocode } from "@/lib/geo/service";
import { withApiHandler } from "@/lib/api/handler";
import { ValidationError } from "@/lib/api/errors";

export const GET = withApiHandler(
  { routeName: "GET /api/geo/search" },
  async (request) => {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q");
    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");

    if (latParam && lngParam) {
      const lat = Number(latParam);
      const lng = Number(lngParam);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        throw new ValidationError("Invalid lat/lng coordinates");
      }
      const place = await reverseGeocode(lat, lng);
      return NextResponse.json({ success: true, data: [place] });
    }

    const candidates = await searchPlaces(q || "");
    return NextResponse.json({ success: true, data: candidates });
  }
);
