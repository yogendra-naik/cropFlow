import { useEffect, useState, useCallback } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import { Input, Select } from '../components/common/FormFields';
import Table from '../components/common/Table';
import { Modal } from '../components/common/Modal';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader } from '../components/common/PageHeader';
import { getFarms, createFarm, SUPPORTED_TALUKS } from '../services/farmService';
import { useFarmer } from '../context/FarmerContext';

export default function Farms() {
  const { farmers, selectedFarmerId } = useFarmer();
  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const [form, setForm] = useState({
    farmer_id: '',
    location: 'Sagara',
    area_acres: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const farmsData = await getFarms();
      setFarms(farmsData);
    } catch (err) {
      setError(err.message || 'Unable to load farms.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedFarmerId) {
      setForm((prev) => ({ ...prev, farmer_id: String(selectedFarmerId) }));
    }
  }, [selectedFarmerId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!form.farmer_id) {
      setFormError('Please select a registered farmer.');
      return;
    }
    if (!form.area_acres || Number(form.area_acres) <= 0) {
      setFormError('Area in acres must be greater than zero.');
      return;
    }

    setSubmitting(true);
    setSuccessMessage(null);
    try {
      const res = await createFarm({
        farmer_id: form.farmer_id,
        location: form.location,
        area_acres: Number(form.area_acres),
      });
      setModalOpen(false);
      setForm((prev) => ({ ...prev, area_acres: '' }));
      setSuccessMessage(res?.message || 'Farm registered successfully.');
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const farmerMap = farmers.reduce((acc, f) => {
    acc[String(f.id)] = f.name || f.email || `Farmer ${f.id}`;
    return acc;
  }, {});

  const columns = [
    {
      key: 'location',
      label: 'Taluk / Location',
      render: (val) => <span className="font-medium text-[#075B3C]">{val}</span>,
    },
    {
      key: 'farmer_id',
      label: 'Farmer',
      render: (val) => farmerMap[String(val)] || val || '—',
    },
    {
      key: 'area_acres',
      label: 'Area (Acres)',
      render: (val) => (val !== null && val !== undefined ? `${val} ac` : '—'),
    },
    {
      key: 'latitude',
      label: 'Coordinates',
      render: (_, row) =>
        row.latitude && row.longitude
          ? `${Number(row.latitude).toFixed(4)}, ${Number(row.longitude).toFixed(4)}`
          : '—',
    },
    {
      key: 'soil_type',
      label: 'Soil Type',
      render: (val) => (val ? <StatusBadge variant="neutral">{val}</StatusBadge> : 'Not specified'),
    },
  ];

  const farmerFarms = selectedFarmerId
    ? farms.filter((f) => String(f.farmer_id) === String(selectedFarmerId))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Farms"
        description="Manage registered Karnataka farms. Currently supported taluks: Sagara and Bengaluru North."
        actions={
          <Button onClick={() => { setFormError(null); setModalOpen(true); }}>
            <Plus className="w-4 h-4" />
            Register Farm
          </Button>
        }
      />

      {successMessage && (
        <div className="p-3 rounded-lg bg-[#EAF6EE] border border-[#075B3C]/20 text-sm text-[#075B3C]">
          {successMessage}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading registered farms..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : farmerFarms.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No farms registered yet."
          description="Register a farm in Sagara or Bengaluru North to start tracking crop batches."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Register First Farm
            </Button>
          }
        />
      ) : (
        <Card padding="p-0">
          <Table columns={columns} data={farmerFarms} />
        </Card>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Register New Farm">
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-[#DC5252]/30 text-xs text-[#DC5252]">
              {formError}
            </div>
          )}

          <Select
            label="Farmer"
            value={form.farmer_id}
            onChange={(e) => setForm({ ...form, farmer_id: e.target.value })}
            placeholder={farmers.length === 0 ? 'No farmers registered' : 'Select a farmer'}
            options={farmers.map((f) => ({ value: String(f.id), label: `${f.name} (${f.email})` }))}
            required
          />

          <Select
            label="Supported Taluk Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            options={SUPPORTED_TALUKS}
            helperText="Backend currently supports Sagara (Shivamogga) and Bengaluru North (Bengaluru Urban)."
            required
          />

          <Input
            label="Area (Acres)"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="e.g. 5.5"
            value={form.area_acres}
            onChange={(e) => setForm({ ...form, area_acres: e.target.value })}
            required
          />

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} disabled={farmers.length === 0}>
              Save Farm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
