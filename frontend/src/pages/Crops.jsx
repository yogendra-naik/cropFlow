import { useEffect, useState, useCallback } from 'react';
import { Sprout, Plus } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import { Input, Select } from '../components/common/FormFields';
import Table from '../components/common/Table';
import { Modal } from '../components/common/Modal';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader } from '../components/common/PageHeader';
import { getCropBatches, createCropBatch, SUPPORTED_CROPS } from '../services/cropService';
import { getFarms } from '../services/farmService';
import { useFarmer } from '../context/FarmerContext';

const CROP_NAMES = Object.keys(SUPPORTED_CROPS);

export default function Crops() {
  const { selectedFarmerId } = useFarmer();
  const [batches, setBatches] = useState([]);
  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const [form, setForm] = useState({
    farm_id: '',
    crop_name: 'Ragi',
    variety: SUPPORTED_CROPS.Ragi[0],
    quantity_kg: '',
    sowing_date: '',
    storage_capacity_kg: '',
    storage_days: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [batchesData, farmsData] = await Promise.all([getCropBatches(), getFarms()]);
      setBatches(batchesData);
      setFarms(farmsData);
      if (farmsData.length > 0 && !form.farm_id) {
        setForm((prev) => ({ ...prev, farm_id: String(farmsData[0].id) }));
      }
    } catch (err) {
      setError(err.message || 'Unable to load crop batches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCropChange = (cropName) => {
    const varieties = SUPPORTED_CROPS[cropName] || ['Standard'];
    setForm((prev) => ({ ...prev, crop_name: cropName, variety: varieties[0] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!form.farm_id) {
      setFormError('Please select a registered farm.');
      return;
    }
    if (!form.quantity_kg || Number(form.quantity_kg) <= 0) {
      setFormError('Quantity (kg) must be greater than zero.');
      return;
    }
    if (!form.sowing_date) {
      setFormError('Sowing date is required.');
      return;
    }

    if (form.storage_capacity_kg !== '' && Number(form.storage_capacity_kg) <= 0) {
      setFormError('Storage capacity must be greater than zero when provided.');
      return;
    }

    setSubmitting(true);
    setSuccessMessage(null);
    try {
      const payload = {
        farm_id: form.farm_id,
        crop_name: form.crop_name,
        variety: form.variety,
        quantity_kg: Number(form.quantity_kg),
        sowing_date: form.sowing_date,
      };
      if (form.storage_capacity_kg) {
        payload.storage_capacity_kg = Number(form.storage_capacity_kg);
      }
      if (form.storage_days !== '') {
        payload.storage_days = Number(form.storage_days);
      }

      const res = await createCropBatch(payload);
      setModalOpen(false);
      setForm((prev) => ({
        ...prev,
        quantity_kg: '',
        sowing_date: '',
        storage_capacity_kg: '',
        storage_days: '',
      }));
      setSuccessMessage(res?.message || 'Crop batch registered successfully.');
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const farmerFarms = selectedFarmerId
    ? farms.filter((f) => String(f.farmer_id) === String(selectedFarmerId))
    : [];
  const farmerFarmIds = new Set(farmerFarms.map((f) => String(f.id)));
  const farmerBatches = batches.filter((b) => farmerFarmIds.has(String(b.farm_id)));

  useEffect(() => {
    if (farmerFarms.length > 0) {
      setForm((prev) => ({
        ...prev,
        farm_id: farmerFarmIds.has(String(prev.farm_id)) ? prev.farm_id : String(farmerFarms[0].id),
      }));
    } else {
      setForm((prev) => ({ ...prev, farm_id: '' }));
    }
  }, [selectedFarmerId, farms.length]);

  const farmMap = farmerFarms.reduce((acc, f) => {
    acc[String(f.id)] = `${f.location} (${f.area_acres} ac)`;
    return acc;
  }, {});

  const columns = [
    {
      key: 'crop_name',
      label: 'Crop',
      render: (val, row) => (
        <div>
          <span className="font-semibold text-[#075B3C]">{val}</span>
          <span className="block text-xs text-gray-500">{row.variety}</span>
        </div>
      ),
    },
    {
      key: 'farm_id',
      label: 'Farm',
      render: (val) => farmMap[String(val)] || val || '—',
    },
    {
      key: 'quantity_kg',
      label: 'Quantity',
      render: (val) => (val !== null && val !== undefined ? `${val} kg` : '—'),
    },
    { key: 'sowing_date', label: 'Sowing Date' },
    {
      key: 'expected_harvest_date',
      label: 'Est. Harvest (Rule-Based)',
      render: (val) => (val ? <StatusBadge variant="success">{val}</StatusBadge> : '—'),
    },
    {
      key: 'storage_capacity_kg',
      label: 'Storage Cap.',
      render: (val) => (val ? `${val} kg` : '—'),
    },
    {
      key: 'storage_days',
      label: 'Storage Days',
      render: (val) => (val !== null && val !== undefined ? `${val} days` : '—'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Crop Batches"
        description="Register crop batches and automatically compute rule-based expected harvest dates."
        actions={
          <Button onClick={() => { setFormError(null); setModalOpen(true); }}>
            <Plus className="w-4 h-4" />
            Add Crop Batch
          </Button>
        }
      />

      {successMessage && (
        <div className="p-3 rounded-lg bg-[#EAF6EE] border border-[#075B3C]/20 text-sm text-[#075B3C]">
          {successMessage}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading crop batches..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : farmerBatches.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title="No crop batches available."
          description="Register a crop batch linked to one of your farms."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Add First Crop Batch
            </Button>
          }
        />
      ) : (
        <Card padding="p-0">
          <Table columns={columns} data={farmerBatches} />
        </Card>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Register Crop Batch">
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-[#DC5252]/30 text-xs text-[#DC5252]">
              {formError}
            </div>
          )}

          <Select
            label="Farm"
            value={form.farm_id}
            onChange={(e) => setForm({ ...form, farm_id: e.target.value })}
            placeholder={farmerFarms.length === 0 ? 'No farms registered for this farmer' : 'Select a farm'}
            options={farmerFarms.map((f) => ({ value: String(f.id), label: `${f.location} — ${f.area_acres} acres` }))}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Crop Name"
              value={form.crop_name}
              onChange={(e) => handleCropChange(e.target.value)}
              options={CROP_NAMES}
              required
            />
            <Select
              label="Seed Variety"
              value={form.variety}
              onChange={(e) => setForm({ ...form, variety: e.target.value })}
              options={SUPPORTED_CROPS[form.crop_name] || ['Standard']}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Quantity (kg)"
              type="number"
              step="0.1"
              min="0.1"
              placeholder="e.g. 500"
              value={form.quantity_kg}
              onChange={(e) => setForm({ ...form, quantity_kg: e.target.value })}
              required
            />
            <Input
              label="Sowing Date"
              type="date"
              value={form.sowing_date}
              onChange={(e) => setForm({ ...form, sowing_date: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Storage Capacity (kg, optional)"
              type="number"
              step="0.1"
              min="0.1"
              placeholder="e.g. 600"
              value={form.storage_capacity_kg}
              onChange={(e) => setForm({ ...form, storage_capacity_kg: e.target.value })}
            />
            <Input
              label="Storage Days (optional)"
              type="number"
              min="0"
              placeholder="e.g. 30"
              value={form.storage_days}
              onChange={(e) => setForm({ ...form, storage_days: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} disabled={farmerFarms.length === 0}>
              Save Crop Batch
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
