const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { parseReverseGeocodeResponse } = require("../dist/src/services/mapsService.js");
const { addressComponent } = require("../dist/src/utils/maps.js");

const INDORE_COORDS = { latitude: 22.74702232301032, longitude: 75.89282079156715 };

describe("addressComponent", () => {
  it("respects type priority instead of array position", () => {
    const components = [
      { longText: "Lig Colony", shortText: "Lig Colony", types: ["sublocality_level_1", "political"] },
      { longText: "Indore Division", shortText: "Indore Div", types: ["administrative_area_level_2", "political"] },
      { longText: "Indore", shortText: "Indore", types: ["locality", "political"] },
    ];
    assert.equal(
      addressComponent(components, "locality", "postal_town", "administrative_area_level_3", "administrative_area_level_2"),
      "Indore",
    );
  });

  it("falls back to shortText when longText is absent", () => {
    const components = [{ shortText: "MP", types: ["administrative_area_level_1"] }];
    assert.equal(addressComponent(components, "administrative_area_level_1"), "MP");
  });
});

describe("parseReverseGeocodeResponse", () => {
  it("extracts full address and components from v4 Indore response", () => {
    const parsed = parseReverseGeocodeResponse(
      {
        results: [
          {
            formattedAddress: "27, Lig Colony, Indore, Madhya Pradesh 452010, India",
            postalAddress: { regionCode: "IN" },
            addressComponents: [
              { longText: "Lig Colony", shortText: "Lig Colony", types: ["sublocality_level_1", "political"] },
              { longText: "Indore", shortText: "Indore", types: ["locality", "political"] },
              { longText: "Indore", shortText: "Indore", types: ["administrative_area_level_3", "political"] },
              { longText: "Indore Division", shortText: "Indore Division", types: ["administrative_area_level_2", "political"] },
              { longText: "Madhya Pradesh", shortText: "MP", types: ["administrative_area_level_1", "political"] },
              { longText: "India", shortText: "IN", types: ["country", "political"] },
              { longText: "452010", shortText: "452010", types: ["postal_code"] },
            ],
          },
        ],
      },
      INDORE_COORDS.latitude,
      INDORE_COORDS.longitude,
    );

    assert.deepEqual(parsed, {
      formattedAddress: "27, Lig Colony, Indore, Madhya Pradesh 452010, India",
      city: "Indore",
      state: "Madhya Pradesh",
      country: "India",
      regionCode: "IN",
      postalCode: "452010",
      latitude: INDORE_COORDS.latitude,
      longitude: INDORE_COORDS.longitude,
      googleMapsUrl: `https://www.google.com/maps?q=${INDORE_COORDS.latitude},${INDORE_COORDS.longitude}`,
    });
  });

  it("searches across all results when first result is incomplete", () => {
    const parsed = parseReverseGeocodeResponse(
      {
        results: [
          {
            formattedAddress: "P2Q9+C5 Indore, Madhya Pradesh, India",
            addressComponents: [{ longText: "Lig Colony", types: ["sublocality_level_1"] }],
          },
          {
            formattedAddress: "27, Lig Colony, Indore, Madhya Pradesh 452010, India",
            addressComponents: [
              { longText: "Indore", types: ["administrative_area_level_3"] },
              { longText: "Madhya Pradesh", types: ["administrative_area_level_1"] },
            ],
          },
          {
            addressComponents: [
              { longText: "India", types: ["country"] },
              { longText: "452010", types: ["postal_code"] },
            ],
          },
        ],
      },
      INDORE_COORDS.latitude,
      INDORE_COORDS.longitude,
    );

    assert.equal(parsed.formattedAddress, "27, Lig Colony, Indore, Madhya Pradesh 452010, India");
    assert.equal(parsed.city, "Indore");
    assert.equal(parsed.state, "Madhya Pradesh");
    assert.equal(parsed.country, "India");
    assert.equal(parsed.postalCode, "452010");
  });

  it("supports postal_town and administrative_area_level_2 fallbacks for city", () => {
    const postalTown = parseReverseGeocodeResponse(
      { results: [{ formattedAddress: "10 High St", addressComponents: [{ longText: "Oxford", types: ["postal_town"] }] }] },
      51.752,
      -1.2577,
    );
    assert.equal(postalTown.city, "Oxford");

    const admin2 = parseReverseGeocodeResponse(
      { results: [{ formattedAddress: "Rural Rd", addressComponents: [{ longText: "Bhopal District", types: ["administrative_area_level_2"] }] }] },
      23.2599,
      77.4126,
    );
    assert.equal(admin2.city, "Bhopal District");
  });

  it("prefers locality in a later result over administrative_area_level_2 in the first result", () => {
    const parsed = parseReverseGeocodeResponse(
      {
        results: [
          {
            formattedAddress: "Area Rd",
            addressComponents: [{ longText: "Indore Division", types: ["administrative_area_level_2"] }],
          },
          {
            addressComponents: [{ longText: "Indore", types: ["locality"] }],
          },
        ],
      },
      INDORE_COORDS.latitude,
      INDORE_COORDS.longitude,
    );
    assert.equal(parsed.city, "Indore");
  });

  it("returns coordinate fallback when results are empty", () => {
    const parsed = parseReverseGeocodeResponse({}, INDORE_COORDS.latitude, INDORE_COORDS.longitude);
    assert.deepEqual(parsed, {
      formattedAddress: `${INDORE_COORDS.latitude}, ${INDORE_COORDS.longitude}`,
      city: null,
      state: null,
      country: null,
      regionCode: null,
      postalCode: null,
      latitude: INDORE_COORDS.latitude,
      longitude: INDORE_COORDS.longitude,
      googleMapsUrl: `https://www.google.com/maps?q=${INDORE_COORDS.latitude},${INDORE_COORDS.longitude}`,
    });
  });

  it("preserves coordinates when results have no usable addressComponents", () => {
    const parsed = parseReverseGeocodeResponse({ results: [{ addressComponents: [] }] }, 10.5, 20.5);
    assert.equal(parsed.formattedAddress, "10.5, 20.5");
    assert.equal(parsed.city, null);
    assert.equal(parsed.state, null);
    assert.equal(parsed.country, null);
    assert.equal(parsed.postalCode, null);
    assert.equal(parsed.latitude, 10.5);
    assert.equal(parsed.longitude, 20.5);
  });
});
