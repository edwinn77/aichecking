import * as Location from 'expo-location';
import config from '../../geocoding_config.json';

export interface LocationData {
  latitude: number;
  longitude: number;
  address: string;
}

export interface LocationSuggestion {
  name: string;
  latitude: number;
  longitude: number;
}

const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
const isGoogle = (config as any).geocoding?.provider?.toLowerCase() === 'google' && !!GOOGLE_API_KEY;

/**
 * Requests permissions and gets the current location with a human readable address.
 */
export async function getCurrentLocation(): Promise<LocationData | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      console.warn('Permission to access location was denied');
      return null;
    }

    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const { address, postcode } = await getAddressFromCoords(coords.latitude, coords.longitude);

    return {
      latitude: coords.latitude,
      longitude: coords.longitude,
      address,
      postcode,
    };
  } catch (err) {
    console.error('Error getting current location:', err);
    return null;
  }
}

/**
 * Turns latitude and longitude into a readable street/city string natively or via Google.
 */
export async function getAddressFromCoords(latitude: number, longitude: number): Promise<{address: string, postcode?: string}> {
  if (isGoogle) {
    try {
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${GOOGLE_API_KEY}`);
      const data = await res.json();
      if (data.status === 'OK' && data.results.length > 0) {
        let postcode = undefined;
        // Find postal code component
        const components = data.results[0].address_components;
        if (components) {
          const pcMatch = components.find((c: any) => c.types.includes('postal_code'));
          if (pcMatch) postcode = pcMatch.long_name;
        }
        return { address: data.results[0].formatted_address, postcode };
      }
    } catch (e) {
      console.warn('Google reverse geocoding failed, falling back...');
    }
  }

  // Fallback to Expo's native platform geocoding
  try {
    const geocodeResults = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (geocodeResults.length > 0) {
      const place = geocodeResults[0];
      const parts = [
        place.streetNumber,
        place.street,
        place.subregion || place.city,
        place.region
      ].filter(Boolean);
      
      const addressStr = parts.length > 0 ? parts.join(', ') : `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      return { address: addressStr, postcode: place.postalCode || undefined };
    }
  } catch (error) {
    console.error('Reverse geocoding error:', error);
  }
  return { address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` };
}

/**
 * Turns a typed address string into latitude and longitude coordinates natively or via Google.
 */
export async function getCoordsFromAddress(address: string): Promise<LocationData | null> {
  if (isGoogle) {
    try {
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GOOGLE_API_KEY}`);
      const data = await res.json();
      if (data.status === 'OK' && data.results.length > 0) {
        const loc = data.results[0].geometry.location;
        return { latitude: loc.lat, longitude: loc.lng, address: data.results[0].formatted_address };
      }
    } catch (e) {
      console.warn('Google forward geocoding failed, falling back...');
    }
  }

  // Fallback to Expo Native
  try {
    const geocodeResults = await Location.geocodeAsync(address);
    if (geocodeResults.length > 0) {
      return {
        latitude: geocodeResults[0].latitude,
        longitude: geocodeResults[0].longitude,
        address,
      };
    }
  } catch (error) {
    console.error('Forward geocoding error:', error);
  }
  return null;
}

/**
 * Fetches search-as-you-type address suggestions dynamically based on provider config.
 */
export async function searchLocationSuggestions(query: string): Promise<LocationSuggestion[]> {
  if (isGoogle) {
    try {
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${GOOGLE_API_KEY}`);
      const data = await res.json();
      if (data.status === 'OK') {
        return data.results.slice(0, 5).map((item: any) => ({
          name: item.formatted_address,
          latitude: item.geometry.location.lat,
          longitude: item.geometry.location.lng,
        }));
      }
    } catch (e) {
      console.error('Google autocomplete error:', e);
    }
    return [];
  }

  // Fallback to Nominatim API
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'FYP-EcoApp/1.0',
        'Accept-Language': 'en'
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      return data.map((item: any) => ({
        name: item.display_name,
        latitude: parseFloat(item.lat),
        longitude: parseFloat(item.lon)
      }));
    }
  } catch (error) {
    console.error('Nominatim autocomplete error:', error);
  }
  return [];
}
