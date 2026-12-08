import { useEffect, useState, useCallback } from 'react';
import {
  MapPin,
  Sprout,
  CalendarClock,
  TrendingDown,
  CloudSun,
  Store,
  Award,
  RefreshCw,
  Maximize2,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Card, SummaryCard } from '../components/common/Card';
import Button from '../components/common/Button';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader, SectionHeader } from '../components/common/PageHeader';
import { getFarmers } from '../services/farmerService';
import { getFarms } from '../services/farmService';
import { getCropBatches } from '../services/cropService';
import { getWeatherRecords, fetchWeatherByLocation } from '../services/weatherService';
import { getMarketPrices, getMarkets } from '../services/mandiService';
import { getLossPredictions } from '../services/lossService';
import { getRecommendations } from '../services/routeService';
import { getStoredFarmerId, setStoredFarmerId } from '../utils/selectedFarmer';

const CHART_COLORS = ['#075B3C', '#1F8A5B', '#F4B942', '#3B82F6', '#DC5252', '#8B5CF6'];

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [refreshMessage, setRefreshMessage] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherLocation, setWeatherLocation] = useState('Sagara');
  const [selectedFarmerId, setSelectedFarmerId] = useState(() => getStoredFarmerId());

  const [data, setData] = useState({
    farmers: [],
    farms: [],
    crops: [],
    weather: [],
    prices: [],
    markets: [],
    losses: [],
    recommendations: [],
  });

  const handleSelectFarmer = (id) => {
    const nextId = String(id);
    setSelectedFarmerId(nextId);
    setStoredFarmerId(nextId);
  };

  const loadDashboard = useCallback(async (isManual = false) => {
    if (isManual) {
      if (refreshing) return;
      setRefreshing(true);
      setRefreshMessage(null);
    } else {
      setLoading(true);
    }
    setError(null);

    const results = await Promise.allSettled([
      getFarmers(),
      getFarms(),
      getCropBatches(),
      getWeatherRecords(),
      getMarketPrices(),
      getMarkets(),
      getLossPredictions(),
      getRecommendations(),
    ]);

    const keys = ['farmers', 'farms', 'crops', 'weather', 'prices', 'markets', 'losses', 'recommendations'];
    const failed = [];
    const nextPatch = {};

    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        nextPatch[keys[idx]] = res.value;
      } else {
        failed.push(`${keys[idx]}: ${res.reason?.message || 'Failed'}`);
      }
    });

    if (nextPatch.farmers) {
      if (nextPatch.farmers.length > 0) {
        const storedId = getStoredFarmerId();
        const validMatch = nextPatch.farmers.find((f) => String(f.id) === String(storedId));
        const nextId = validMatch ? String(validMatch.id) : String(nextPatch.farmers[0].id);
        setSelectedFarmerId(nextId);
        setStoredFarmerId(nextId);
      } else {
        setSelectedFarmerId('');
        setStoredFarmerId('');
      }
    }

    setData((prev) => ({ ...prev, ...nextPatch }));

    if (failed.length > 0) {
      setError(`Some dashboard requests failed: ${failed.join(' | ')}`);
    } else if (isManual) {
      setRefreshMessage('Dashboard data refreshed successfully.');
    }

    setLoading(false);
    setRefreshing(false);
  }, [refreshing]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefreshWeather = async () => {
    setWeatherLoading(true);
    try {
      await fetchWeatherByLocation(weatherLocation);
      const updatedWeather = await getWeatherRecords();
      setData((prev) => ({ ...prev, weather: updatedWeather }));
    } catch (err) {
      setError(`Weather refresh failed: ${err.message}`);
    } finally {
      setWeatherLoading(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading CropFlow agricultural overview..." />;
  }

  if (error && data.farms.length === 0 && data.crops.length === 0) {
    return <ErrorState message={error} onRetry={loadDashboard} />;
  }

  // Filter farmer-specific records by selectedFarmerId
  const farmerFarms = selectedFarmerId
    ? data.farms.filter((f) => String(f.farmer_id) === String(selectedFarmerId))
    : [];
  const farmerFarmIds = new Set(farmerFarms.map((f) => String(f.id)));
  const farmerCrops = data.crops.filter((c) => farmerFarmIds.has(String(c.farm_id)));
  const farmerCropIds = new Set(farmerCrops.map((c) => String(c.id)));
  const farmerLosses = data.losses.filter((l) => farmerCropIds.has(String(l.crop_batch_id)));
  const farmerRecommendations = data.recommendations.filter(
    (r) => !r.crop_batch_id || farmerCropIds.has(String(r.crop_batch_id))
  );

  // Calculations from selected farmer's real backend records only
  const totalFarms = farmerFarms.length;
  const totalArea = farmerFarms.reduce((sum, f) => sum + (Number(f.area_acres) || 0), 0);
  const activeCrops = farmerCrops.length;
  const today = new Date().toISOString().slice(0, 10);
  const upcomingHarvests = farmerCrops.filter(
    (c) => c.expected_harvest_date && c.expected_harvest_date >= today
  );
  const totalLossPredictions = farmerLosses.length;
  const totalEstimatedLossKg = farmerLosses.reduce(
    (sum, l) => sum + (Number(l.total_loss_kg) || 0),
    0
  );

  const latestWeather = data.weather.length > 0 ? data.weather[data.weather.length - 1] : null;

  // Chart datasets from selected farmer's real records
  const cropDistribution = Object.values(
    farmerCrops.reduce((acc, c) => {
      const name = c.crop_name || 'Unknown';
      if (!acc[name]) acc[name] = { name, quantity: 0, count: 0 };
      acc[name].quantity += Number(c.quantity_kg) || 0;
      acc[name].count += 1;
      return acc;
    }, {})
  );

  const areaByLocation = Object.values(
    farmerFarms.reduce((acc, f) => {
      const loc = f.location || 'Unknown';
      if (!acc[loc]) acc[loc] = { name: loc, acres: 0 };
      acc[loc].acres += Number(f.area_acres) || 0;
      return acc;
    }, {})
  );

  const lossChartData = farmerLosses.slice(0, 8).map((l, idx) => ({
    name: l.crop_batch_id ? `Batch ${String(l.crop_batch_id).slice(0, 6)}` : `#${idx + 1}`,
    lossKg: Number(l.total_loss_kg) || 0,
    usableKg: Number(l.remaining_usable_quantity_kg) || 0,
  }));

  const marketMap = data.markets.reduce((acc, m) => {
    acc[m.id] = m.name || m.market_name || m.location || `Market ${m.id}`;
    return acc;
  }, {});

  const mandiChartData = data.prices.slice(0, 8).map((p) => ({
    name: p.commodity || 'Commodity',
    modalPrice: Number(p.modal_price_per_quintal) || 0,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agricultural Intelligence Dashboard"
        description={`Overview of registered farms, crops, weather, post-harvest losses, and Karnataka mandi prices — ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}`}
        actions={
          <div className="flex items-center gap-2.5">
            {data.farmers.length > 0 && (
              <select
                aria-label="Select Farmer"
                value={selectedFarmerId}
                onChange={(e) => handleSelectFarmer(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-[#17231D] focus:outline-none focus:ring-2 focus:ring-[#075B3C]/25"
              >
                {data.farmers.map((f) => (
                  <option key={f.id} value={String(f.id)}>
                    {f.name}
                  </option>
                ))}
              </select>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadDashboard(true)}
              loading={refreshing}
              disabled={refreshing}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh All'}
            </Button>
          </div>
        }
      />

      {refreshMessage && (
        <div className="p-3 rounded-lg bg-[#EAF6EE] border border-[#075B3C]/20 text-sm text-[#075B3C]">
          {refreshMessage}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-[#DC5252]/30 text-sm text-[#DC5252] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <SummaryCard
          title="Total Farms"
          value={totalFarms}
          subtitle="Registered in Karnataka"
          icon={MapPin}
          highlight
        />
        <SummaryCard
          title="Cultivated Area"
          value={totalFarms > 0 ? `${totalArea.toFixed(1)} ac` : null}
          unavailable={totalFarms === 0}
          subtitle="Total registered acres"
          icon={Maximize2}
        />
        <SummaryCard
          title="Active Crop Batches"
          value={activeCrops}
          subtitle="Tracked batches"
          icon={Sprout}
        />
        <SummaryCard
          title="Upcoming Harvests"
          value={upcomingHarvests.length}
          subtitle="Rule-based estimates"
          icon={CalendarClock}
        />
        <SummaryCard
          title="Loss Predictions"
          value={totalLossPredictions}
          subtitle="Saved assessments"
          icon={TrendingDown}
        />
        <SummaryCard
          title="Est. Total Loss"
          value={totalLossPredictions > 0 ? `${totalEstimatedLossKg.toFixed(1)} kg` : null}
          unavailable={totalLossPredictions === 0}
          subtitle="Across assessed batches"
          icon={AlertTriangle}
        />
      </div>

      {/* Weather + Harvest Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <SectionHeader
            title="Weather Overview"
            subtitle="Latest saved Open-Meteo record"
            action={
              <div className="flex items-center gap-2">
                <select
                  value={weatherLocation}
                  onChange={(e) => setWeatherLocation(e.target.value)}
                  className="text-xs border border-gray-300 rounded-lg px-2 py-1.5 bg-white"
                >
                  <option value="Sagara">Sagara</option>
                  <option value="Bengaluru North">Bengaluru North</option>
                </select>
                <Button size="sm" variant="secondary" onClick={handleRefreshWeather} loading={weatherLoading}>
                  <RefreshCw className="w-3.5 h-3.5" />
                  Fetch
                </Button>
              </div>
            }
          />
          {latestWeather ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-[#EAF6EE]/60">
                <p className="text-xs text-[#17231D]/65">Temperature</p>
                <p className="text-lg font-bold text-[#075B3C] mt-1">
                  {latestWeather.temperature !== null && latestWeather.temperature !== undefined
                    ? `${latestWeather.temperature}°C`
                    : 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F9F7]">
                <p className="text-xs text-[#17231D]/65">Humidity</p>
                <p className="text-lg font-bold text-[#17231D] mt-1">
                  {latestWeather.humidity !== null && latestWeather.humidity !== undefined
                    ? `${latestWeather.humidity}%`
                    : 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F9F7]">
                <p className="text-xs text-[#17231D]/65">Rainfall</p>
                <p className="text-lg font-bold text-[#17231D] mt-1">
                  {latestWeather.rainfall_mm !== null && latestWeather.rainfall_mm !== undefined
                    ? `${latestWeather.rainfall_mm} mm`
                    : 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F9F7]">
                <p className="text-xs text-[#17231D]/65">Forecast Date</p>
                <p className="text-sm font-semibold text-[#17231D] mt-1.5">
                  {latestWeather.forecast_date || 'N/A'}
                </p>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={CloudSun}
              title="Weather information is currently unavailable"
              description="Select a supported taluk and click Fetch to retrieve Open-Meteo weather."
            />
          )}
        </Card>

        <Card>
          <SectionHeader
            title="Upcoming Harvests"
            subtitle="Rule-based crop maturity estimates"
            action={<StatusBadge variant="success">Rule-Based</StatusBadge>}
          />
          {upcomingHarvests.length > 0 ? (
            <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
              {upcomingHarvests.slice(0, 5).map((crop) => (
                <div
                  key={crop.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#F7F9F7] border border-gray-100"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#17231D]">
                      {crop.crop_name} <span className="font-normal text-xs text-gray-500">({crop.variety})</span>
                    </p>
                    <p className="text-xs text-[#17231D]/65">
                      Sown: {crop.sowing_date} • Qty: {crop.quantity_kg} kg
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-[#075B3C]">Est. Harvest</p>
                    <p className="text-sm font-semibold text-[#17231D]">{crop.expected_harvest_date}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CalendarClock}
              title="No upcoming harvests"
              description="Register a crop batch to compute its rule-based harvest date."
            />
          )}
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <SectionHeader title="Crop Distribution (kg)" subtitle="Registered crop batch quantities" />
          {cropDistribution.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cropDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="quantity" name="Quantity (kg)" fill="#075B3C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={Sprout} title="No crop batches available" description="Charts will appear once crop batches are registered." />
          )}
        </Card>

        <Card>
          <SectionHeader title="Cultivated Area by Location" subtitle="Acres per supported taluk" />
          {areaByLocation.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={areaByLocation}
                    dataKey="acres"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ name, acres }) => `${name}: ${acres} ac`}
                  >
                    {areaByLocation.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={MapPin} title="No farms registered yet" description="Register a farm to view cultivated area distribution." />
          )}
        </Card>

        <Card>
          <SectionHeader title="Post-Harvest Loss Analysis" subtitle="Usable vs. total loss (kg)" />
          {lossChartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={lossChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="usableKg" name="Usable (kg)" fill="#075B3C" stackId="a" />
                  <Bar dataKey="lossKg" name="Total Loss (kg)" fill="#DC5252" stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={TrendingDown} title="No loss predictions available" description="Run a post-harvest loss estimation to view analysis." />
          )}
        </Card>

        <Card>
          <SectionHeader title="Mandi Modal Price Comparison" subtitle="₹ per quintal (latest records)" />
          {mandiChartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mandiChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="modalPrice" name="Modal Price (₹/qtl)" fill="#F4B942" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={Store} title="No mandi price records available" description="Import or fetch mandi prices to compare commodities." />
          )}
        </Card>
      </div>

      {/* Recommendations + Recent Mandi Prices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <SectionHeader title="Saved Market Recommendations" subtitle="Existing records from backend" />
          {farmerRecommendations.length > 0 ? (
            <div className="space-y-3">
              {farmerRecommendations.slice(0, 4).map((rec, idx) => (
                <div key={rec.id || idx} className="p-3 rounded-lg bg-[#EAF6EE]/50 border border-[#075B3C]/15">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#075B3C]">
                      {marketMap[rec.market_id] || rec.market_name || `Market #${rec.market_id || idx + 1}`}
                    </span>
                    {rec.net_return !== undefined && (
                      <StatusBadge variant="success">Net: ₹{rec.net_return}</StatusBadge>
                    )}
                  </div>
                  {(rec.recommendation_reason || rec.reason) && (
                    <p className="text-xs text-[#17231D]/75 mt-1">
                      {rec.recommendation_reason || rec.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Award} title="No recommendations generated yet" description="Saved market recommendations will appear here when available." />
          )}
        </Card>

        <Card>
          <SectionHeader title="Recent Mandi Prices" subtitle="Karnataka APMC market rates" />
          {data.prices.length > 0 ? (
            <div className="space-y-2.5">
              {data.prices.slice(0, 5).map((p, idx) => (
                <div key={p.id || idx} className="flex items-center justify-between p-3 rounded-lg bg-[#F7F9F7]">
                  <div>
                    <p className="text-sm font-semibold text-[#17231D]">{p.commodity || 'Commodity'}</p>
                    <p className="text-xs text-[#17231D]/65">
                      {marketMap[p.market_id] || p.market_name || 'APMC Market'} • {p.arrival_date || 'N/A'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-[#075B3C]">
                      ₹{p.modal_price_per_quintal ?? '—'}/qtl
                    </p>
                    <p className="text-[11px] text-[#17231D]/60">
                      Min ₹{p.min_price_per_quintal ?? '—'} / Max ₹{p.max_price_per_quintal ?? '—'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Store} title="No mandi price records available" description="Visit the Market / Mandi page to view or import prices." />
          )}
        </Card>
      </div>
    </div>
  );
}
