import { useEffect, useState, useCallback, useMemo } from 'react';
import { Truck, MapPin, Navigation } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import Table from '../components/common/Table';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader, SectionHeader } from '../components/common/PageHeader';
import { getRoutes, generateRoutes } from '../services/routeService';
import { getFarms } from '../services/farmService';
import { getCropBatches } from '../services/cropService';
import { getMarkets } from '../services/mandiService';
import { useFarmer } from '../context/FarmerContext';

// Fix default Leaflet marker icons in Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function RouteTransport() {
  const { selectedFarmerId } = useFarmer();
  const [routes, setRoutes] = useState([]);
  const [farms, setFarms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [geometries, setGeometries] = useState({});
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [routesData, farmsData, batchesData, marketsData] = await Promise.all([
        getRoutes(),
        getFarms(),
        getCropBatches(),
        getMarkets(),
      ]);
      setRoutes(routesData);
      setFarms(farmsData);
      setBatches(batchesData);
      setMarkets(marketsData);
    } catch (err) {
      setError(err.message || 'Unable to load route information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateRoutes = async () => {
    if (!selectedFarmerId) return;
    setGenerating(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await generateRoutes(selectedFarmerId);
      setStatusMessage(res?.message || 'Routes generated.');
      if (res?.geometries) {
        setGeometries((prev) => ({ ...prev, ...res.geometries }));
      }
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to generate routes.');
    } finally {
      setGenerating(false);
    }
  };

  const farmerFarms = selectedFarmerId
    ? farms.filter((f) => String(f.farmer_id) === String(selectedFarmerId))
    : [];
  const farmerFarmIds = new Set(farmerFarms.map((f) => String(f.id)));
  const farmerBatchIds = new Set(
    batches.filter((b) => farmerFarmIds.has(String(b.farm_id))).map((b) => String(b.id))
  );
  const farmerRoutes = routes.filter(
    (r) => !r.crop_batch_id || farmerBatchIds.has(String(r.crop_batch_id))
  );

  const marketMap = useMemo(() => {
    return markets.reduce((acc, m) => {
      acc[String(m.id)] = m.markets_name || m.name || m.market_name || m.location || `Market ${m.id}`;
      return acc;
    }, {});
  }, [markets]);

  const batchMap = useMemo(() => {
    return batches.reduce((acc, b) => {
      acc[String(b.id)] = `${b.crop_name} (${b.variety})`;
      return acc;
    }, {});
  }, [batches]);

  const validFarms = farmerFarms.filter((f) => f.latitude && f.longitude);
  const validMarkets = markets.filter((m) => m.latitude && m.longitude);
  const hasCoordinates = validFarms.length > 0 || validMarkets.length > 0;

  const mapCenter = validFarms[0]
    ? [Number(validFarms[0].latitude), Number(validFarms[0].longitude)]
    : validMarkets[0]
    ? [Number(validMarkets[0].latitude), Number(validMarkets[0].longitude)]
    : [13.5, 76.0];

  const columns = [
    {
      key: 'crop_batch_id',
      label: 'Crop Batch',
      render: (val) => batchMap[String(val)] || val || '—',
    },
    {
      key: 'market_id',
      label: 'Destination Market',
      render: (val) => <span className="font-semibold text-[#075B3C]">{marketMap[String(val)] || val || '—'}</span>,
    },
    {
      key: 'distance_km',
      label: 'Distance',
      render: (val) => (val !== null && val !== undefined ? `${val} km` : '—'),
    },
    {
      key: 'travel_time_minutes',
      label: 'Travel Time',
      render: (val) => (val !== null && val !== undefined ? `${val} min` : '—'),
    },
    {
      key: 'transport_cost',
      label: 'Transport Cost',
      render: (val) => (val !== null && val !== undefined ? `₹${val}` : '—'),
    },
    {
      key: 'id',
      label: 'Status',
      render: () => <StatusBadge variant="success">Calculated</StatusBadge>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Route & Transport"
        description="OSRM road routes from your farms to Karnataka APMC markets (₹15/km)."
        actions={
          <Button onClick={handleGenerateRoutes} loading={generating} disabled={!selectedFarmerId || generating}>
            <Navigation className="w-4 h-4" />
            {generating ? 'Generating Routes...' : 'Generate Routes'}
          </Button>
        }
      />

      {statusMessage && (
        <div className="p-3 rounded-lg bg-[#EAF6EE] border border-[#075B3C]/20 text-sm text-[#075B3C]">
          {statusMessage}
        </div>
      )}

      <Card>
        <SectionHeader
          title="Farm & Market Map"
          subtitle="Displays markers and OSRM road polylines where coordinates exist"
        />
        {loading ? (
          <LoadingState message="Loading map coordinates..." />
        ) : !hasCoordinates ? (
          <EmptyState
            icon={MapPin}
            title="Map coordinates unavailable"
            description="No farms or markets with latitude/longitude coordinates are currently available."
          />
        ) : (
          <div className="h-80 rounded-xl overflow-hidden border border-gray-200">
            <MapContainer center={mapCenter} zoom={7} className="h-full w-full">
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {validFarms.map((farm) => (
                <Marker key={`farm-${farm.id}`} position={[Number(farm.latitude), Number(farm.longitude)]}>
                  <Popup>
                    <strong>Farm:</strong> {farm.location} ({farm.area_acres} acres)
                  </Popup>
                </Marker>
              ))}
              {validMarkets.map((market) => (
                <Marker key={`market-${market.id}`} position={[Number(market.latitude), Number(market.longitude)]}>
                  <Popup>
                    <strong>Market:</strong> {market.markets_name || market.name || market.location}
                  </Popup>
                </Marker>
              ))}
              {Object.entries(geometries).map(([key, latlngs]) =>
                latlngs.length > 0 ? (
                  <Polyline key={key} positions={latlngs} color="#075B3C" weight={3} opacity={0.8} />
                ) : null
              )}
            </MapContainer>
          </div>
        )}
      </Card>

      {loading ? (
        <LoadingState message="Loading saved routes..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : farmerRoutes.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No route information available."
          description="Click Generate Routes above to calculate OSRM road distances and transport costs."
        />
      ) : (
        <Card padding="p-0">
          <Table columns={columns} data={[...farmerRoutes].reverse()} />
        </Card>
      )}
    </div>
  );
}
