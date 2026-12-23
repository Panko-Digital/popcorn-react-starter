/**
 * CollectionMap
 *
 * Renders a Google Map with markers for records that contain geopoint fields.
 * Uses @vis.gl/react-google-maps for a lightweight, modern React wrapper.
 *
 * Requires VITE_GOOGLE_MAPS_API_KEY to be set in your .env file.
 *
 * @example
 * ```tsx
 * <CollectionMap
 *   records={records}
 *   geopointField="location"
 *   titleField="name"
 * />
 * ```
 */

import { useMemo, useState, useCallback, useEffect } from "react";
import {
  APIProvider,
  Map,
  AdvancedMarker,
  InfoWindow,
  useMap,
} from "@vis.gl/react-google-maps";
import { MapPin } from "lucide-react";

const MAPS_API_KEY = typeof window !== "undefined" && window.POPCORN_SITE_CONFIG
  ? window.POPCORN_SITE_CONFIG.mapsBrowserKey
  : import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

interface GeoPoint {
  lat: number;
  lng: number;
}

interface CollectionMapProps {
  /** Records containing geopoint data */
  records: Record<string, any>[];
  /** The field ID that contains the geopoint { lat, lng } */
  geopointField: string;
  latitudeField?: string;
  longitudeField?: string;
  /** Optional field ID to use as marker label */
  titleField?: string;
  /** Optional field ID for additional info shown in the popup */
  descriptionField?: string;
  /** Map height */
  height?: string;
  className?: string;
}

export function readPoint(value: unknown): GeoPoint | null {
  const pair = typeof value === "string" ? value.split(",") :
    value && typeof value === "object" && "lat" in value && "lng" in value ? [value.lat, value.lng] : [];
  if (pair.length !== 2 || pair.some(v => typeof v !== "number" && (typeof v !== "string" || !v.trim()))) return null;
  const [lat, lng] = pair.map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? {lat, lng} : null;
}

export function CollectionMap({
  records,
  geopointField,
  latitudeField,
  longitudeField,
  titleField,
  descriptionField,
  height = "400px",
  className = "",
}: CollectionMapProps) {
  // Extract records with valid geopoints
  const markers = useMemo(() => {
    return records
      .map((record, index) => {
        const separate = latitudeField && longitudeField
          ? readPoint({lat: record[latitudeField], lng: record[longitudeField]}) : null;
        const position = separate || readPoint(record[geopointField]);
        if (!position) return null;

        return {
          id: record.id || `marker-${index}`,
          position,
          title: titleField
            ? String(record[titleField] || (descriptionField && record[descriptionField]) || `Location ${index + 1}`)
            : `Location ${index + 1}`,
          description: descriptionField
            ? String(record[descriptionField] || "")
            : undefined,
        };
      })
      .filter(Boolean) as Array<{
      id: string;
      position: GeoPoint;
      title: string;
      description?: string;
    }>;
  }, [records, geopointField, latitudeField, longitudeField, titleField, descriptionField]);

  // Calculate map center from markers
  const center = useMemo(() => {
    if (markers.length === 0) return { lat: -33.8688, lng: 151.2093 }; // Default: Sydney
    const avgLat =
      markers.reduce((sum, m) => sum + m.position.lat, 0) / markers.length;
    const avgLng =
      markers.reduce((sum, m) => sum + m.position.lng, 0) / markers.length;
    return { lat: avgLat, lng: avgLng };
  }, [markers]);

  if (!MAPS_API_KEY && markers.length) {
    return <ul className={className}>{markers.map(marker =>
      <li key={marker.id}><a className="inline-flex gap-2 items-center underline py-1" href={`https://www.google.com/maps/search/?api=1&query=${marker.position.lat},${marker.position.lng}`}>
        <MapPin size={16}/> View {marker.title} on Google Maps
      </a></li>
    )}</ul>;
  }

  if (markers.length === 0) {
    return (
      <div
        className={`flex items-center justify-center bg-gray-100 rounded-lg border border-gray-200 ${className}`}
        style={{ height }}
      >
        <p className="text-sm text-gray-500">No locations to display on map.</p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg overflow-hidden border border-gray-200 ${className}`}
      style={{ height }}
    >
      <APIProvider apiKey={MAPS_API_KEY}>
        <Map
          defaultCenter={center}
          defaultZoom={markers.length === 1 ? 14 : 10}
          gestureHandling="cooperative"
          mapId="enhanced-collection-map"
          className="w-full h-full"
        >
          <MapMarkers markers={markers} />
        </Map>
      </APIProvider>
    </div>
  );
}

// ─── Map Markers with Info Windows ────────────────────────────────────────────

function MapMarkers({
  markers,
}: {
  markers: Array<{
    id: string;
    position: GeoPoint;
    title: string;
    description?: string;
  }>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const map = useMap();

  const positions = JSON.stringify(markers.map(m => m.position));
  useEffect(() => {
    if (!map) return;
    const points: GeoPoint[] = JSON.parse(positions);
    const bounds = new google.maps.LatLngBounds();
    points.forEach(point => bounds.extend(point));
    if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
      map.setCenter(points[0]);
      map.setZoom(14);
    } else map.fitBounds(bounds, 48);
  }, [map, positions]);

  const handleMarkerClick = useCallback(
    (marker: (typeof markers)[0]) => {
      setSelectedId(marker.id);
      map?.panTo(marker.position);
    },
    [map],
  );

  const selectedMarker = markers.find((m) => m.id === selectedId);

  return (
    <>
      {markers.map((marker) => (
        <AdvancedMarker
          key={marker.id}
          position={marker.position}
          title={marker.title}
          onClick={() => handleMarkerClick(marker)}
        />
      ))}

      {selectedMarker && (
        <InfoWindow
          position={selectedMarker.position}
          onCloseClick={() => setSelectedId(null)}
        >
          <div className="p-1 max-w-[200px]">
            <h4 className="font-semibold text-sm text-gray-900">
              {selectedMarker.title}
            </h4>
            {selectedMarker.description && (
              <p className="text-xs text-gray-600 mt-1">
                {selectedMarker.description}
              </p>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}
