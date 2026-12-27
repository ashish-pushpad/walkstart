export type AddressComponent = {
  longText?: string;
  shortText?: string;
  types?: string[];
};

export function googleMapsUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

export function addressComponent(
  components: AddressComponent[] | undefined,
  ...types: string[]
) {
  if (!components?.length) return null;
  for (const type of types) {
    const match = components.find((component) => component.types?.includes(type));
    const value = match?.longText?.trim() || match?.shortText?.trim();
    if (value) return value;
  }
  return null;
}
