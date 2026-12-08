import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  User,
  Phone,
  Mail,
  Calendar,
  Plus,
  Leaf,
  MapPin,
  Sprout,
  Maximize2,
} from 'lucide-react';
import Button from '../components/common/Button';
import { Input } from '../components/common/FormFields';
import { Modal } from '../components/common/Modal';
import { LoadingState, ErrorState, EmptyState } from '../components/common/States';
import { getFarmers, createFarmer } from '../services/farmerService';
import { getFarms } from '../services/farmService';
import { getCropBatches } from '../services/cropService';
import { getStoredFarmerId, setStoredFarmerId } from '../utils/selectedFarmer';

function ProfileBanner({ farmers, selectedFarmerId, onSelectFarmer, onOpenRegister }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#075B3C]/15 bg-gradient-to-r from-[#EAF6EE] via-[#E2F3E8] to-[#D4ECD9] min-h-[150px] flex flex-col justify-center px-6 sm:px-10 py-6">
      {/* Agricultural Landscape SVG Illustration */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none select-none"
        viewBox="0 0 1200 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {/* Distant hills */}
        <path
          d="M0 140 Q 220 75, 480 125 T 960 110 T 1200 130 L 1200 200 L 0 200 Z"
          fill="#C5E4CE"
          opacity="0.55"
        />
        <path
          d="M0 160 Q 320 115, 650 148 T 1200 140 L 1200 200 L 0 200 Z"
          fill="#9ED2AD"
          opacity="0.55"
        />
        {/* Foreground green fields */}
        <path
          d="M0 175 Q 400 150, 800 168 T 1200 162 L 1200 200 L 0 200 Z"
          fill="#58A86C"
          opacity="0.45"
        />
        {/* Tree */}
        <g transform="translate(860, 82)">
          <rect x="18" y="42" width="7" height="30" rx="2" fill="#2E6F40" opacity="0.7" />
          <circle cx="22" cy="28" r="24" fill="#3B8C52" opacity="0.75" />
          <circle cx="8" cy="36" r="15" fill="#4BA163" opacity="0.7" />
          <circle cx="35" cy="36" r="15" fill="#4BA163" opacity="0.7" />
        </g>
        {/* Tractor */}
        <g transform="translate(990, 118)" fill="#075B3C" opacity="0.85">
          <rect x="14" y="18" width="44" height="22" rx="4" />
          <rect x="28" y="4" width="24" height="16" rx="3" fill="#063D2E" />
          <rect x="32" y="7" width="14" height="9" rx="1" fill="#EAF6EE" opacity="0.8" />
          <rect x="10" y="10" width="5" height="10" rx="1" />
          <circle cx="20" cy="44" r="10" fill="#063D2E" />
          <circle cx="20" cy="44" r="4" fill="#EAF6EE" />
          <circle cx="52" cy="40" r="15" fill="#063D2E" />
          <circle cx="52" cy="40" r="6" fill="#EAF6EE" />
        </g>
      </svg>

      {/* Banner Content */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#17231D] tracking-tight">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-[#17231D]/75">
            View your registration details and account information.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {farmers.length > 1 && (
            <select
              aria-label="Select Farmer"
              value={selectedFarmerId}
              onChange={(e) => onSelectFarmer(e.target.value)}
              className="rounded-lg border border-[#075B3C]/25 bg-white/95 px-3 py-2 text-xs font-medium text-[#17231D] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#075B3C]/30"
            >
              {farmers.map((f) => (
                <option key={f.id} value={String(f.id)}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
          <Button size="sm" onClick={onOpenRegister}>
            <Plus className="w-4 h-4" />
            Register Farmer
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Profile() {
  const [farmers, setFarmers] = useState([]);
  const [farms, setFarms] = useState([]);
  const [crops, setCrops] = useState([]);
  const [selectedFarmerId, setSelectedFarmerId] = useState(() => getStoredFarmerId());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });

  const handleSelectFarmer = (id) => {
    const nextId = String(id);
    setSelectedFarmerId(nextId);
    setStoredFarmerId(nextId);
  };

  const loadProfileData = useCallback(async (preferredFarmerId = null) => {
    setLoading(true);
    setError(null);
    try {
      const [farmersData, farmsData, cropsData] = await Promise.all([
        getFarmers(),
        getFarms(),
        getCropBatches(),
      ]);
      setFarmers(farmersData);
      setFarms(farmsData);
      setCrops(cropsData);

      if (farmersData.length > 0) {
        const storedId = preferredFarmerId || getStoredFarmerId();
        const validMatch = farmersData.find((f) => String(f.id) === String(storedId));
        const nextId = validMatch ? String(validMatch.id) : String(farmersData[0].id);
        setSelectedFarmerId(nextId);
        setStoredFarmerId(nextId);
      } else {
        setSelectedFarmerId('');
        setStoredFarmerId('');
      }
    } catch (err) {
      setError(err.message || 'Unable to load farmer profile data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const selectedFarmer = useMemo(
    () => farmers.find((f) => String(f.id) === selectedFarmerId) || null,
    [farmers, selectedFarmerId]
  );

  const farmerStats = useMemo(() => {
    if (!selectedFarmer) {
      return { totalFarms: 0, activeCrops: 0, totalArea: 0 };
    }
    const farmerFarms = farms.filter(
      (farm) => String(farm.farmer_id) === String(selectedFarmer.id)
    );
    const farmIds = new Set(farmerFarms.map((f) => String(f.id)));
    const farmerCrops = crops.filter((c) => farmIds.has(String(c.farm_id)));
    const totalArea = farmerFarms.reduce(
      (sum, f) => sum + (Number(f.area_acres) || 0),
      0
    );

    return {
      totalFarms: farmerFarms.length,
      activeCrops: farmerCrops.length,
      totalArea,
    };
  }, [selectedFarmer, farms, crops]);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (form.name.trim().length < 2) {
      setFormError('Name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createFarmer({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      });
      const createdFarmer = res?.data?.[0];
      const createdId = createdFarmer?.id ? String(createdFarmer.id) : null;
      if (createdFarmer) {
        setFarmers((prev) => [...prev, createdFarmer]);
      }
      if (createdId) {
        setSelectedFarmerId(createdId);
        setStoredFarmerId(createdId);
      }
      setModalOpen(false);
      setForm({ name: '', email: '', phone: '' });
      await loadProfileData(createdId);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const registrationDateRaw =
    selectedFarmer?.created_at || selectedFarmer?.registration_date || null;
  const registrationDateFormatted = registrationDateRaw
    ? new Date(registrationDateRaw).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <div className="space-y-6">
      <ProfileBanner
        farmers={farmers}
        selectedFarmerId={selectedFarmerId}
        onSelectFarmer={handleSelectFarmer}
        onOpenRegister={() => setModalOpen(true)}
      />

      {loading ? (
        <LoadingState message="Loading farmer profile..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProfileData} />
      ) : !selectedFarmer ? (
        <EmptyState
          icon={User}
          title="No farmers registered yet."
          description="Register a farmer to view profile details and farm statistics."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Register First Farmer
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN — Farmer Profile Card (~1/3 width) */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-gray-200/80 shadow-xs p-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-full bg-[#EAF6EE] flex items-center justify-center">
                <User className="w-11 h-11 text-[#075B3C]" />
              </div>

              <h2 className="mt-4 text-xl font-bold text-[#17231D]">
                {selectedFarmer.name}
              </h2>

              <span className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF6EE] text-[#075B3C] text-xs font-medium">
                <Leaf className="w-3.5 h-3.5" />
                Registered Farmer
              </span>
            </div>

            <div className="mt-6 pt-5 border-t border-gray-100 space-y-4 text-sm">
              <div className="flex items-center gap-3 text-[#17231D]/85">
                <Phone className="w-4 h-4 text-[#075B3C] shrink-0" />
                <span className="truncate">{selectedFarmer.phone || 'Not provided'}</span>
              </div>

              <div className="flex items-center gap-3 text-[#17231D]/85">
                <Mail className="w-4 h-4 text-[#075B3C] shrink-0" />
                <span className="truncate">{selectedFarmer.email || 'Not provided'}</span>
              </div>

              {registrationDateFormatted && (
                <div className="flex items-start gap-3 text-[#17231D]/85">
                  <Calendar className="w-4 h-4 text-[#075B3C] shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs text-[#17231D]/60">Registered on</span>
                    <span className="font-medium">{registrationDateFormatted}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN — Farmer Information + Statistics (~2/3 width) */}
          <div className="lg:col-span-8 space-y-6">
            {/* Farmer Information Card */}
            <div className="bg-white rounded-xl border border-gray-200/80 shadow-xs p-6">
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-8 h-8 rounded-full bg-[#EAF6EE] flex items-center justify-center">
                  <User className="w-4 h-4 text-[#075B3C]" />
                </div>
                <h3 className="text-base font-semibold text-[#17231D]">Farmer Information</h3>
              </div>

              <div className="divide-y divide-gray-100 text-sm">
                <div className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                  <span className="sm:w-44 text-[#17231D]/60">Full Name</span>
                  <span className="font-medium text-[#17231D]">{selectedFarmer.name}</span>
                </div>

                <div className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                  <span className="sm:w-44 text-[#17231D]/60">Email Address</span>
                  <span className="font-medium text-[#17231D] break-all">
                    {selectedFarmer.email || 'Not provided'}
                  </span>
                </div>

                <div className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                  <span className="sm:w-44 text-[#17231D]/60">Phone Number</span>
                  <span className="font-medium text-[#17231D]">
                    {selectedFarmer.phone || 'Not provided'}
                  </span>
                </div>

                {registrationDateFormatted && (
                  <div className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                    <span className="sm:w-44 text-[#17231D]/60">Registration Date</span>
                    <span className="font-medium text-[#17231D]">
                      {registrationDateFormatted}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Farmer Statistics Section */}
            <div className="bg-white rounded-xl border border-gray-200/80 shadow-xs p-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#EAF6EE]/75 p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#D7EDE0] flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-[#075B3C]" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#17231D]/70">Total Farms</p>
                    <p className="text-2xl font-bold text-[#17231D] mt-0.5">
                      {farmerStats.totalFarms}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#EAF6EE]/75 p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#D7EDE0] flex items-center justify-center shrink-0">
                    <Sprout className="w-5 h-5 text-[#075B3C]" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#17231D]/70">Active Crops</p>
                    <p className="text-2xl font-bold text-[#17231D] mt-0.5">
                      {farmerStats.activeCrops}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#EAF6EE]/75 p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#D7EDE0] flex items-center justify-center shrink-0">
                    <Maximize2 className="w-5 h-5 text-[#075B3C]" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#17231D]/70">Total Area</p>
                    <p className="text-2xl font-bold text-[#17231D] mt-0.5">
                      {farmerStats.totalFarms > 0
                        ? `${farmerStats.totalArea.toFixed(2)} acres`
                        : 'Unavailable'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Register Farmer Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Register Farmer">
        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-[#DC5252]/30 text-xs text-[#DC5252]">
              {formError}
            </div>
          )}
          <Input
            label="Full Name"
            placeholder="e.g. Ramesh Gowda"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Input
            label="Email"
            type="email"
            placeholder="e.g. ramesh@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <Input
            label="Phone"
            placeholder="e.g. +91 9876543210"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            required
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Farmer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
