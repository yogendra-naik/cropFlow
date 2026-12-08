import { useState } from 'react';
import { Layers, Search, Sprout, Info } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import { Input } from '../components/common/FormFields';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader, SectionHeader } from '../components/common/PageHeader';
import { getSoilHealth, getCropRecommendations } from '../services/soilHealthService';

export default function SoilHealth() {
  const [query, setQuery] = useState({
    district: '',
    block: '',
    village: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [soilData, setSoilData] = useState(null);
  const [recommendations, setRecommendations] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    setError(null);
    setSoilData(null);
    setRecommendations(null);

    if (!query.district.trim() || !query.block.trim() || !query.village.trim()) {
      setError('District, block, and village are all required.');
      return;
    }

    setLoading(true);
    try {
      const [soilRes, recRes] = await Promise.allSettled([
        getSoilHealth(query.district.trim(), query.block.trim(), query.village.trim()),
        getCropRecommendations({
          district: query.district.trim(),
          block: query.block.trim(),
          village: query.village.trim(),
        }),
      ]);

      if (soilRes.status === 'fulfilled') {
        setSoilData(soilRes.value);
      } else {
        setError(soilRes.reason?.message || 'Soil health data not found for this village.');
      }

      if (recRes.status === 'fulfilled') {
        setRecommendations(recRes.value);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const latestRecord = soilData?.records?.[0];
  const percentages = latestRecord?.soil_health_percentages;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Village-Level Soil Health"
        description="Historical village-level soil health summary and heuristic crop suitability."
        actions={<StatusBadge variant="warning">Village-Level Historical Data</StatusBadge>}
      />

      <Card>
        <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <Input
            label="District"
            placeholder="e.g. Shivamogga"
            value={query.district}
            onChange={(e) => setQuery({ ...query, district: e.target.value })}
            required
          />
          <Input
            label="Block / Taluk"
            placeholder="e.g. Sagara"
            value={query.block}
            onChange={(e) => setQuery({ ...query, block: e.target.value })}
            required
          />
          <Input
            label="Village"
            placeholder="Enter village name"
            value={query.village}
            onChange={(e) => setQuery({ ...query, village: e.target.value })}
            required
          />
          <Button type="submit" loading={loading} className="w-full">
            <Search className="w-4 h-4" />
            Search Soil Data
          </Button>
        </form>
      </Card>

      <div className="p-4 rounded-xl bg-[#EAF6EE] border border-[#075B3C]/15 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#075B3C] shrink-0 mt-0.5" />
        <p className="text-xs text-[#17231D]/80 leading-relaxed">
          <strong>Scope Notice:</strong> Soil health indicators shown here are{' '}
          <strong>village-level historical summaries</strong> from <code>soil_health_summary</code>, not individual
          farm laboratory test reports.
        </p>
      </div>

      {loading && <LoadingState message="Fetching village soil health & crop recommendations..." />}
      {error && <ErrorState message={error} />}

      {!loading && !error && !soilData && (
        <EmptyState
          icon={Layers}
          title="No soil health information loaded"
          description="Enter a district, block, and village above to view historical soil distributions."
        />
      )}

      {recommendations?.recommended_crops?.length > 0 && (
        <Card>
          <SectionHeader
            title="Heuristic Crop Suitability"
            subtitle={`Data Year: ${recommendations.data_year || 'N/A'} • ${recommendations.data_scope}`}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendations.recommended_crops.map((item) => (
              <div key={item.crop} className="p-4 rounded-xl bg-[#F7F9F7] border border-gray-200">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#075B3C] flex items-center gap-1.5">
                    <Sprout className="w-4 h-4" />
                    {item.crop}
                  </span>
                  <StatusBadge variant="success">{item.suitability_score}%</StatusBadge>
                </div>
                <p className="text-xs text-[#17231D]/70 mt-2">{item.reason}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {percentages && (
        <Card>
          <SectionHeader
            title="Soil Parameter Distributions"
            subtitle={`${soilData.village}, ${soilData.block}, ${soilData.district} (Year: ${latestRecord.year || 'N/A'})`}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(percentages).map(([param, info]) => (
              <div key={param} className="p-4 rounded-xl border border-gray-200 bg-white">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold capitalize text-[#17231D]">
                    {param.replace(/_/g, ' ')}
                  </h3>
                  <span className="text-xs text-gray-500">{info.total_observations} obs.</span>
                </div>
                <div className="space-y-1.5">
                  {Object.entries(info.categories || {}).map(([cat, vals]) => (
                    <div key={cat} className="flex items-center justify-between text-xs">
                      <span className="capitalize text-[#17231D]/75">{cat}</span>
                      <span className="font-medium text-[#075B3C]">
                        {vals.percentage}% ({vals.count})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
