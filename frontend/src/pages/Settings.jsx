import { useState } from 'react';
import { Card } from '../components/common/Card';
import { Select } from '../components/common/FormFields';
import { PageHeader, SectionHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/States';

export default function Settings() {
  const [density, setDensity] = useState('comfortable');
  const [defaultTaluk, setDefaultTaluk] = useState('Sagara');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Frontend display preferences and application information."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <SectionHeader title="Display Preferences" subtitle="Local browser preferences only" />
          <div className="space-y-4">
            <Select
              label="Table Density"
              value={density}
              onChange={(e) => setDensity(e.target.value)}
              options={[
                { value: 'comfortable', label: 'Comfortable' },
                { value: 'compact', label: 'Compact' },
              ]}
            />
            <Select
              label="Default Taluk"
              value={defaultTaluk}
              onChange={(e) => setDefaultTaluk(e.target.value)}
              options={[
                { value: 'Sagara', label: 'Sagara (Shivamogga)' },
                { value: 'Bengaluru North', label: 'Bengaluru North (Bengaluru Urban)' },
              ]}
            />
          </div>
        </Card>

        <Card>
          <SectionHeader title="Application Information" subtitle="Read-only environment status" />
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-[#17231D]/70">Platform</span>
              <span className="font-medium">CropFlow Agricultural Intelligence</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-[#17231D]/70">Backend API</span>
              <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                {import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}
              </code>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[#17231D]/70">Supported Region</span>
              <StatusBadge variant="success">Karnataka, India</StatusBadge>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
