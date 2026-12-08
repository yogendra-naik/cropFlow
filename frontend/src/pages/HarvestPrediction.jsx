import { useState } from 'react';
import { CalendarClock, Info } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import { Input, Select } from '../components/common/FormFields';
import { StatusBadge } from '../components/common/States';
import { PageHeader, SectionHeader } from '../components/common/PageHeader';
import { SUPPORTED_CROPS } from '../services/cropService';
import { predictHarvestDate } from '../services/harvestService';

const CROP_NAMES = Object.keys(SUPPORTED_CROPS);

export default function HarvestPrediction() {
  const [form, setForm] = useState({
    crop: 'Ragi',
    variety: SUPPORTED_CROPS.Ragi[0],
    sowing_date: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleCropChange = (crop) => {
    const varieties = SUPPORTED_CROPS[crop] || ['Standard'];
    setForm((prev) => ({ ...prev, crop, variety: varieties[0] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.sowing_date) {
      setError('Please select a sowing date.');
      return;
    }

    setLoading(true);
    try {
      const res = await predictHarvestDate(form);
      setResult(res);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const prediction = result?.harvest_prediction;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Harvest Prediction"
        description="Estimate the harvest window from crop maturity duration and sowing date."
        actions={<StatusBadge variant="success">Rule-based crop maturity estimate</StatusBadge>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <SectionHeader title="Crop Maturity Parameters" subtitle="Enter crop, variety, and sowing date" />
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-[#DC5252]/30 text-xs text-[#DC5252]">
                {error}
              </div>
            )}

            <Select
              label="Crop"
              value={form.crop}
              onChange={(e) => handleCropChange(e.target.value)}
              options={CROP_NAMES}
              required
            />

            <Select
              label="Seed Variety"
              value={form.variety}
              onChange={(e) => setForm({ ...form, variety: e.target.value })}
              options={SUPPORTED_CROPS[form.crop] || ['Standard']}
              required
            />

            <Input
              label="Sowing Date"
              type="date"
              value={form.sowing_date}
              onChange={(e) => setForm({ ...form, sowing_date: e.target.value })}
              required
            />

            <Button type="submit" loading={loading} className="w-full">
              <CalendarClock className="w-4 h-4" />
              Estimate Harvest Window
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7">
          <SectionHeader
            title="Estimated Harvest Window"
            subtitle="Rule-based crop maturity estimate (not a machine-learning model)"
          />
          {!prediction ? (
            <div className="py-12 text-center text-sm text-[#17231D]/60">
              Submit crop details on the left to calculate the earliest and latest harvest dates.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#EAF6EE] border border-[#075B3C]/15 flex items-start gap-3">
                <Info className="w-5 h-5 text-[#075B3C] shrink-0 mt-0.5" />
                <div className="text-xs text-[#17231D]/80 leading-relaxed">
                  <strong>Method:</strong> Rule-based crop maturity estimate using standard maturity duration (
                  {prediction.maturity_duration_days?.min_days}–{prediction.maturity_duration_days?.max_days} days) for{' '}
                  <strong>{prediction.crop}</strong> ({prediction.variety}).
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#F7F9F7] border border-gray-200">
                  <p className="text-xs text-[#17231D]/65">Sowing Date</p>
                  <p className="text-lg font-bold text-[#17231D] mt-1">{prediction.sowing_date}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#EAF6EE] border border-[#075B3C]/20">
                  <p className="text-xs text-[#075B3C] font-medium">Earliest Harvest</p>
                  <p className="text-lg font-bold text-[#075B3C] mt-1">{prediction.earliest_harvest_date}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#EAF6EE] border border-[#075B3C]/20">
                  <p className="text-xs text-[#075B3C] font-medium">Latest Harvest</p>
                  <p className="text-lg font-bold text-[#075B3C] mt-1">{prediction.latest_harvest_date}</p>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
