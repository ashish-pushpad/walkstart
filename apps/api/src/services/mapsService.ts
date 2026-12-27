import { env } from "../config/env";
import { ApiError } from "../utils/apiError";
import { addressComponent, googleMapsUrl, type AddressComponent } from "../utils/maps";
import type { z } from "zod";
import type { coordinatesSchema } from "../validators/mapsValidators";

type Coordinates = z.infer<typeof coordinatesSchema>;

export type GeocodeResultItem = {
  formattedAddress?: string;
  postalAddress?: {
    regionCode?: string;
    postalCode?: string;
    administrativeArea?: string;
    locality?: string;
  };
  addressComponents?: AddressComponent[];
  types?: string[];
};

export type GeocodeResult = {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: Array<{ reason?: string }>;
  };
  results?: GeocodeResultItem[];
};

const CITY_COMPONENT_TYPES = [
  "locality",
  "postal_town",
  "administrative_area_level_3",
  "administrative_area_level_2",
] as const;

function coordinateFallback(latitude: number, longitude: number) {
  return {
    formattedAddress: `${latitude}, ${longitude}`,
    city: null,
    state: null,
    country: null,
    regionCode: null,
    postalCode: null,
    latitude,
    longitude,
    googleMapsUrl: googleMapsUrl(latitude, longitude),
  };
}

function findComponentAcrossResults(results: GeocodeResultItem[], ...types: string[]) {
  for (const type of types) {
    for (const item of results) {
      const value = addressComponent(item.addressComponents, type);
      if (value) return value;
    }
  }
  return null;
}

function findBestFormattedAddress(results: GeocodeResultItem[]) {
  const candidates = results
    .map((item) => item.formattedAddress?.trim())
    .filter((value): value is string => Boolean(value));
  // Prefer a full street/area address over a bare plus code when multiple results exist
  const readable = candidates.find((value) => !/^[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{2,3}\b/.test(value));
  return readable || candidates[0] || null;
}

export function parseReverseGeocodeResponse(result: GeocodeResult | null, latitude: number, longitude: number) {
  const results = Array.isArray(result?.results) ? result.results : [];
  if (!results.length) {
    return coordinateFallback(latitude, longitude);
  }

  const city = findComponentAcrossResults(results, ...CITY_COMPONENT_TYPES)
    || results.find((item) => item.postalAddress?.locality?.trim())?.postalAddress?.locality?.trim()
    || null;
  const state = findComponentAcrossResults(results, "administrative_area_level_1")
    || results.find((item) => item.postalAddress?.administrativeArea?.trim())?.postalAddress?.administrativeArea?.trim()
    || null;
  const regionCode = results.find((item) => item.postalAddress?.regionCode?.trim())?.postalAddress?.regionCode?.trim()
    || null;
  const country = findComponentAcrossResults(results, "country")
    || regionCode
    || null;
  const postalCode = findComponentAcrossResults(results, "postal_code")
    || results.find((item) => item.postalAddress?.postalCode?.trim())?.postalAddress?.postalCode?.trim()
    || null;
  const formattedAddress = findBestFormattedAddress(results)
    || [city, state, postalCode, country].filter(Boolean).join(", ")
    || `${latitude}, ${longitude}`;

  return {
    formattedAddress,
    city,
    state,
    country,
    regionCode,
    postalCode,
    latitude,
    longitude,
    googleMapsUrl: googleMapsUrl(latitude, longitude),
  };
}

function buildGoogleApiError(response: Response, result: { error?: { message?: string; status?: string; details?: Array<{ reason?: string }> } } | null, serviceLabel: string) {
  const apiError = result?.error;
  const googleStatus = apiError?.status || `HTTP_${response.status}`;
  const errorMessage = apiError?.message || "";
  const reasons = (apiError?.details || []).map((detail) => detail.reason).filter(Boolean);
  const invalidKey = reasons.includes("API_KEY_INVALID") || /api key not valid/i.test(errorMessage);
  const billingDisabled = reasons.includes("BILLING_DISABLED") || /enable billing/i.test(errorMessage);
  const quotaExceeded = response.status === 429 || googleStatus === "RESOURCE_EXHAUSTED";
  const permissionDenied = response.status === 403 || googleStatus === "PERMISSION_DENIED";
  const error = invalidKey
    ? "Google Maps API key is invalid. Check GOOGLE_MAPS_API_KEY on the server."
    : billingDisabled
      ? "Google Maps billing is disabled for the configured API key."
      : quotaExceeded
        ? `${serviceLabel} quota has been exceeded. Please try again later.`
        : permissionDenied
          ? `${serviceLabel} denied the request. Check that the API is enabled and the key allows server-side requests.`
          : `${serviceLabel} failed (${googleStatus}).`;
  console.error(`${serviceLabel} failed`, {
    httpStatus: response.status,
    googleStatus,
    reasons,
    billingDisabled,
  });
  return new ApiError(quotaExceeded ? 429 : 502, error);
}

export async function reverseGeocode({ latitude, longitude }: Coordinates) {
  if (!env.googleMapsApiKey) {
    console.warn("GOOGLE_MAPS_API_KEY is not configured; returning raw coordinates for reverse geocoding.");
    return coordinateFallback(latitude, longitude);
  }

  const url = new URL("https://geocode.googleapis.com/v4/geocode/location");
  url.searchParams.set("location.latitude", String(latitude));
  url.searchParams.set("location.longitude", String(longitude));
  const response = await fetch(url, {
    headers: {
      "X-Goog-Api-Key": env.googleMapsApiKey,
    },
  });
  const result = await response.json().catch(() => null) as GeocodeResult | null;
  if (!response.ok) {
    throw buildGoogleApiError(response, result, "Google Geocoding");
  }

  return parseReverseGeocodeResponse(result, latitude, longitude);
}

export async function autocompletePlaces(input: string) {
  if (!env.googleMapsApiKey) throw new ApiError(503, "Google Places search is not configured");
  const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": env.googleMapsApiKey,
      "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.mainText.text",
    },
    body: JSON.stringify({ input }),
  });
  const result = await response.json().catch(() => null) as {
    error?: { message?: string; status?: string; details?: Array<{ reason?: string }> };
    suggestions?: Array<{
      placePrediction?: {
        placeId?: string;
        text?: { text?: string };
        structuredFormat?: { mainText?: { text?: string } };
      };
    }>;
  } | null;
  if (!response.ok) {
    throw buildGoogleApiError(response, result, "Google Places search");
  }
  return {
    suggestions: (result?.suggestions || []).flatMap(({ placePrediction }) =>
      placePrediction?.placeId ? [{
        placeId: placePrediction.placeId,
        text: placePrediction.text?.text || "",
        name: placePrediction.structuredFormat?.mainText?.text || placePrediction.text?.text || "",
      }] : []),
  };
}

export type PlaceDetailsApiResponse = {
  error?: { message?: string; status?: string; details?: Array<{ reason?: string }> };
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  addressComponents?: AddressComponent[];
  googleMapsUri?: string;
};

export function parsePlaceDetailsResponse(result: PlaceDetailsApiResponse | null) {
  const latitude = result?.location?.latitude;
  const longitude = result?.location?.longitude;
  if (!result?.id || !result.formattedAddress || latitude === undefined || longitude === undefined) {
    throw new ApiError(502, "Google Place details are incomplete");
  }
  return {
    googlePlaceId: result.id,
    name: result.displayName?.text || "",
    formattedAddress: result.formattedAddress,
    city: addressComponent(result.addressComponents, ...CITY_COMPONENT_TYPES),
    state: addressComponent(result.addressComponents, "administrative_area_level_1"),
    country: addressComponent(result.addressComponents, "country"),
    postalCode: addressComponent(result.addressComponents, "postal_code"),
    latitude,
    longitude,
    googleMapsUrl: result.googleMapsUri || googleMapsUrl(latitude, longitude),
  };
}

export async function getPlaceDetails(placeId: string) {
  if (!env.googleMapsApiKey) throw new ApiError(503, "Google Places details are not configured");
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": env.googleMapsApiKey,
      "X-Goog-FieldMask": "id,displayName,formattedAddress,location,addressComponents,googleMapsUri",
    },
  });
  const result = await response.json().catch(() => null) as PlaceDetailsApiResponse | null;
  if (!response.ok) {
    throw buildGoogleApiError(response, result, "Google Place details");
  }
  return parsePlaceDetailsResponse(result);
}
