import { useEffect, useState, useCallback, useMemo } from 'react';
import { Award, Sparkles } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import Table from '../components/common/Table';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader } from '../components/common/PageHeader';
import { getRecommendations, generateRecommendations } from '../services/routeService';
import { getFarms } from '../services/farmService';
import { getCropBatches } from '../services/cropService';
import { getMarkets } from '../services/mandiService';
import { useFarmer } from '../context/FarmerContext';

export default function Recommendations() {
  const { selectedFarmerId } = useFarmer();
  const [recommendations, setRecommendations] = useState([]);
  const [farms, setFarms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recData, farmsData, batchesData, marketsData] = await Promise.all([
        getRecommendations(),
        getFarms(),
        getCropBatches(),
        getMarkets(),
      ]);
      setRecommendations(recData);
      setFarms(farmsData);
      setBatches(batchesData);
      setMarkets(marketsData);
    } catch (err) {
      setError(err.message || 'Unable to load recommendations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    if (!selectedFarmerId) return;
    setGenerating(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await generateRecommendations(selectedFarmerId);
      setStatusMessage(res?.message || 'Recommendations generated.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to generate recommendations.');
    } finally {
      setGenerating(false);
    }
  };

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

  const columns = [
    {
      key: 'crop_batch_id',
      label: 'Crop',
      render: (val) => batchMap[String(val)] || val || '—',
    },
    {
      key: 'market_id',
      label: 'Recommended Market',
      render: (val) => <span className="font-semibold text-[#075B3C]">{marketMap[String(val)] || val || '—'}</span>,
    },
    {
      key: 'expected_revenue',
      label: 'Expected Revenue',
      render: (val) => (val !== null && val !== undefined ? `₹${Number(val).toLocaleString('en-IN')}` : '—'),
    },
    {
      key: 'expected_loss',
      label: 'Expected Loss',
      render: (val) => (val !== null && val !== undefined ? `₹${Number(val).toLocaleString('en-IN')}` : '—'),
    },
    {
      key: 'transport_cost',
      label: 'Transport Cost',
      render: (val) => (val !== null && val !== undefined ? `₹${Number(val).toLocaleString('en-IN')}` : '—'),
    },
    {
      key: 'net_return',
      label: 'Net Return',
      render: (val) =>
        val !== null && val !== undefined ? (
          <StatusBadge variant="success">₹{Number(val).toLocaleString('en-IN')}</StatusBadge>
        ) : (
          '—'
        ),
    },
    { key: 'recommendation_reason', label: 'Reason' },
  ];

  const farmerFarmIds = new Set(
    farms.filter((f) => String(f.farmer_id) === String(selectedFarmerId)).map((f) => String(f.id))
  );
  const farmerBatchIds = new Set(
    batches.filter((b) => farmerFarmIds.has(String(b.farm_id))).map((b) => String(b.id))
  );
  const farmerRecommendations = recommendations.filter(
    (r) => !r.crop_batch_id || farmerBatchIds.has(String(r.crop_batch_id))
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market Recommendations"
        description="Rank Karnataka APMC markets by expected net return for the selected farmer's crops."
        actions={
          <Button onClick={handleGenerate} loading={generating} disabled={!selectedFarmerId || generating}>
            <Sparkles className="w-4 h-4" />
            {generating ? 'Generating...' : 'Generate Recommendations'}
          </Button>
        }
      />

      {statusMessage && (
        <div className="p-3 rounded-lg bg-[#EAF6EE] border border-[#075B3C]/20 text-sm text-[#075B3C]">
          {statusMessage}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading market recommendations..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : farmerRecommendations.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No recommendations generated yet."
          description="Click Generate Recommendations to rank markets using your registered crops and live mandi prices."
          action={
            <Button onClick={handleGenerate} loading={generating} disabled={!selectedFarmerId}>
              <Sparkles className="w-4 h-4" />
              Generate Recommendations
            </Button>
          }
        />
      ) : (
        <Card padding="p-0">
          <Table columns={columns} data={[...farmerRecommendations].reverse()} />
        </Card>
      )}
    </div>
  );
}
