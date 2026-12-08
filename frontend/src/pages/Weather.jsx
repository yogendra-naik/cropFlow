import { useEffect, useState, useCallback } from 'react';
import { CloudSun, RefreshCw, Thermometer, Droplets, CloudRain, Calendar } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import { Select } from '../components/common/FormFields';
import Table from '../components/common/Table';
import { LoadingState, ErrorState, EmptyState } from '../components/common/States';
import { PageHeader, SectionHeader } from '../components/common/PageHeader';
import { getWeatherRecords, fetchWeatherByLocation } from '../services/weatherService';
import { SUPPORTED_TALUKS } from '../services/farmService';

export default function Weather() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState('Sagara');

  const loadWeather = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getWeatherRecords();
      setRecords(data);
    } catch (err) {
      setError(err.message || 'Unable to fetch weather records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeather();
  }, [loadWeather]);

  const handleFetchWeather = async () => {
    setFetching(true);
    setError(null);
    try {
      await fetchWeatherByLocation(selectedLocation);
      await loadWeather();
    } catch (err) {
      setError(err.message || 'Failed to fetch live weather.');
    } finally {
      setFetching(false);
    }
  };

  const latest = records.length > 0 ? records[records.length - 1] : null;

  const columns = [
    { key: 'forecast_date', label: 'Forecast Date' },
    {
      key: 'temperature',
      label: 'Temperature',
      render: (val) => (val !== null && val !== undefined ? `${val} °C` : '—'),
    },
    {
      key: 'humidity',
      label: 'Humidity',
      render: (val) => (val !== null && val !== undefined ? `${val}%` : '—'),
    },
    {
      key: 'rainfall_mm',
      label: 'Rainfall',
      render: (val) => (val !== null && val !== undefined ? `${val} mm` : '—'),
    },
    {
      key: 'latitude',
      label: 'Coordinates',
      render: (_, row) =>
        row.latitude && row.longitude
          ? `${Number(row.latitude).toFixed(4)}, ${Number(row.longitude).toFixed(4)}`
          : '—',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weather Monitoring"
        description="Open-Meteo weather data for supported Karnataka taluks. Click Fetch Weather to update."
        actions={
          <div className="flex items-center gap-2">
            <div className="w-52">
              <Select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                options={SUPPORTED_TALUKS}
              />
            </div>
            <Button onClick={handleFetchWeather} loading={fetching}>
              <RefreshCw className="w-4 h-4" />
              Fetch Weather
            </Button>
          </div>
        }
      />

      {error && <ErrorState message={error} onRetry={loadWeather} />}

      {loading ? (
        <LoadingState message="Loading saved weather records..." />
      ) : !latest ? (
        <EmptyState
          icon={CloudSun}
          title="Weather information is currently unavailable."
          description="Select Sagara or Bengaluru North and click Fetch Weather to retrieve Open-Meteo data."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-[#EAF6EE] border-[#075B3C]/15">
              <div className="flex items-center gap-3">
                <Thermometer className="w-6 h-6 text-[#075B3C]" />
                <div>
                  <p className="text-xs text-[#17231D]/65">Temperature</p>
                  <p className="text-2xl font-bold text-[#075B3C]">{latest.temperature ?? 'N/A'} °C</p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-center gap-3">
                <Droplets className="w-6 h-6 text-[#075B3C]" />
                <div>
                  <p className="text-xs text-[#17231D]/65">Humidity</p>
                  <p className="text-2xl font-bold text-[#17231D]">{latest.humidity ?? 'N/A'}%</p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-center gap-3">
                <CloudRain className="w-6 h-6 text-[#075B3C]" />
                <div>
                  <p className="text-xs text-[#17231D]/65">Rainfall</p>
                  <p className="text-2xl font-bold text-[#17231D]">{latest.rainfall_mm ?? 'N/A'} mm</p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-center gap-3">
                <Calendar className="w-6 h-6 text-[#075B3C]" />
                <div>
                  <p className="text-xs text-[#17231D]/65">Forecast Date</p>
                  <p className="text-lg font-bold text-[#17231D]">{latest.forecast_date || 'N/A'}</p>
                </div>
              </div>
            </Card>
          </div>

          <Card padding="p-0">
            <div className="p-5 pb-3">
              <SectionHeader title="Saved Weather History" subtitle="Records stored in Supabase" />
            </div>
            <Table columns={columns} data={[...records].reverse()} />
          </Card>
        </>
      )}
    </div>
  );
}
