import { useEffect, useState, useCallback } from 'react';
import { TrendingDown, Calculator } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import { Input, Select } from '../components/common/FormFields';
import Table from '../components/common/Table';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader, SectionHeader } from '../components/common/PageHeader';
import { getCropBatches } from '../services/cropService';
import { getFarms } from '../services/farmService';
import { useFarmer } from '../context/FarmerContext';
import {
  getLossPredictions,
  predictPostHarvestLoss,
  STORAGE_METHODS,
  PACKAGING_TYPES,
} from '../services/lossService';

export default function LossEstimation() {
  const { selectedFarmerId } = useFarmer();
  const [farms, setFarms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [latestResult, setLatestResult] = useState(null);

  const [form, setForm] = useState({
    crop_batch_id: '',
    harvested_quantity_kg: '',
    initial_damaged_quantity_kg: '0',
    storage_method: 'warehouse',
    storage_duration_days: '30',
    packaging_type: 'gunny bags',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [farmsData, batchesData, predsData] = await Promise.all([
        getFarms(),
        getCropBatches(),
        getLossPredictions(),
      ]);
      setFarms(farmsData);
      setBatches(batchesData);
      setPredictions(predsData);
    } catch (err) {
      setError(err.message || 'Unable to load loss estimation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!form.crop_batch_id) {
      setFormError('Please select a registered crop batch.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await predictPostHarvestLoss({
        crop_batch_id: form.crop_batch_id,
        harvested_quantity_kg: Number(form.harvested_quantity_kg),
        initial_damaged_quantity_kg: Number(form.initial_damaged_quantity_kg),
        storage_method: form.storage_method,
        storage_duration_days: Number(form.storage_duration_days),
        packaging_type: form.packaging_type,
      });
      setLatestResult(res.prediction);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const farmerFarmIds = new Set(
    farms
      .filter((f) => String(f.farmer_id) === String(selectedFarmerId))
      .map((f) => String(f.id))
  );
  const farmerBatches = batches.filter((b) => farmerFarmIds.has(String(b.farm_id)));
  const farmerBatchIds = new Set(farmerBatches.map((b) => String(b.id)));
  const farmerPredictions = predictions.filter((p) =>
    farmerBatchIds.has(String(p.crop_batch_id))
  );

  useEffect(() => {
    if (farmerBatches.length > 0) {
      setForm((prev) => ({
        ...prev,
        crop_batch_id: farmerBatchIds.has(String(prev.crop_batch_id))
          ? prev.crop_batch_id
          : String(farmerBatches[0].id),
      }));
    } else {
      setForm((prev) => ({ ...prev, crop_batch_id: '' }));
    }
  }, [selectedFarmerId, farms.length, batches.length]);

  const columns = [
    {
      key: 'crop_batch_id',
      label: 'Batch ID',
      render: (val) => <span className="font-mono text-xs">{String(val).slice(0, 8)}...</span>,
    },
    { key: 'harvested_quantity_kg', label: 'Harvested (kg)' },
    { key: 'estimated_storage_loss_kg', label: 'Storage Loss (kg)' },
    { key: 'remaining_usable_quantity_kg', label: 'Usable (kg)' },
    {
      key: 'total_loss_percent',
      label: 'Total Loss %',
      render: (val) => <StatusBadge variant="warning">{val}%</StatusBadge>,
    },
    { key: 'storage_method', label: 'Storage' },
    { key: 'estimation_method', label: 'Method' },
    {
      key: 'prediction_date',
      label: 'Date',
      render: (val) => (val ? String(val).slice(0, 10) : '—'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Post-Harvest Loss Estimation"
        description="Calculate baseline storage loss (Version 2.0) for a registered crop batch."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <SectionHeader title="Estimate Loss" subtitle="Matches backend PostHarvestLossRequest" />
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-[#DC5252]/30 text-xs text-[#DC5252]">
                {formError}
              </div>
            )}

            <Select
              label="Crop Batch"
              value={form.crop_batch_id}
              onChange={(e) => setForm({ ...form, crop_batch_id: e.target.value })}
              placeholder={farmerBatches.length === 0 ? 'No crop batches for this farmer' : 'Select a crop batch'}
              options={farmerBatches.map((b) => ({
                value: String(b.id),
                label: `${b.crop_name} (${b.variety}) — ${b.quantity_kg} kg`,
              }))}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Harvested Qty (kg)"
                type="number"
                step="0.1"
                min="0.1"
                value={form.harvested_quantity_kg}
                onChange={(e) => setForm({ ...form, harvested_quantity_kg: e.target.value })}
                required
              />
              <Input
                label="Initial Damaged (kg)"
                type="number"
                step="0.1"
                min="0"
                value={form.initial_damaged_quantity_kg}
                onChange={(e) => setForm({ ...form, initial_damaged_quantity_kg: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Storage Method"
                value={form.storage_method}
                onChange={(e) => setForm({ ...form, storage_method: e.target.value })}
                options={STORAGE_METHODS}
                required
              />
              <Input
                label="Storage Duration (days)"
                type="number"
                min="1"
                value={form.storage_duration_days}
                onChange={(e) => setForm({ ...form, storage_duration_days: e.target.value })}
                required
              />
            </div>

            <Select
              label="Packaging Type"
              value={form.packaging_type}
              onChange={(e) => setForm({ ...form, packaging_type: e.target.value })}
              options={PACKAGING_TYPES}
              required
            />

            <Button type="submit" loading={submitting} disabled={farmerBatches.length === 0} className="w-full">
              <Calculator className="w-4 h-4" />
              Calculate & Save Loss
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7">
          <SectionHeader title="Latest Estimation Result" subtitle="Actual backend calculation output" />
          {!latestResult ? (
            <div className="py-12 text-center text-sm text-[#17231D]/60">
              Submit the form to compute and save a post-harvest loss prediction.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#EAF6EE]">
                  <p className="text-xs text-[#075B3C]">Remaining Usable</p>
                  <p className="text-xl font-bold text-[#075B3C] mt-1">
                    {latestResult.remaining_usable_quantity_kg} kg
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-red-50">
                  <p className="text-xs text-[#DC5252]">Total Loss</p>
                  <p className="text-xl font-bold text-[#DC5252] mt-1">
                    {latestResult.total_loss_kg} kg ({latestResult.total_loss_percent}%)
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F9F7]">
                  <p className="text-xs text-[#17231D]/65">Storage Loss</p>
                  <p className="text-xl font-bold text-[#17231D] mt-1">
                    {latestResult.estimated_storage_loss_kg} kg
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#17231D]/70">
                <strong>Method:</strong> {latestResult.estimation_method} (v{latestResult.model_version}).{' '}
                {latestResult.note}
              </p>
            </div>
          )}
        </Card>
      </div>

      {loading ? (
        <LoadingState message="Loading saved loss predictions..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : farmerPredictions.length === 0 ? (
        <EmptyState
          icon={TrendingDown}
          title="No loss predictions available."
          description="Run an estimation above to save your first post-harvest loss record."
        />
      ) : (
        <Card padding="p-0">
          <div className="p-5 pb-3">
            <SectionHeader title="Saved Loss Predictions" />
          </div>
          <Table columns={columns} data={[...farmerPredictions].reverse()} />
        </Card>
      )}
    </div>
  );
}
