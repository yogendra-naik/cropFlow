import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { getFarmers } from '../services/farmerService';
import { getStoredFarmerId, setStoredFarmerId } from '../utils/selectedFarmer';

const FarmerContext = createContext(null);

export function FarmerProvider({ children }) {
  const [farmers, setFarmers] = useState([]);
  const [selectedFarmerId, setSelectedFarmerId] = useState(() => getStoredFarmerId());
  const [loadingFarmers, setLoadingFarmers] = useState(true);

  const selectFarmer = useCallback((id) => {
    const nextId = id ? String(id) : '';
    setSelectedFarmerId(nextId);
    setStoredFarmerId(nextId);
  }, []);

  const refreshFarmers = useCallback(async (preferredId = null) => {
    setLoadingFarmers(true);
    try {
      const raw = await getFarmers();
      // Exclude placeholder test records where name and email are literally "string"
      const valid = raw.filter(
        (f) => !(String(f.name).trim() === 'string' && String(f.email).trim() === 'string')
      );
      setFarmers(valid);

      if (valid.length > 0) {
        const targetId = preferredId || getStoredFarmerId();
        const match = valid.find((f) => String(f.id) === String(targetId));
        const nextId = match ? String(match.id) : String(valid[0].id);
        setSelectedFarmerId(nextId);
        setStoredFarmerId(nextId);
      } else {
        setSelectedFarmerId('');
        setStoredFarmerId('');
      }
    } catch {
      // Handled by individual pages if needed
    } finally {
      setLoadingFarmers(false);
    }
  }, []);

  useEffect(() => {
    refreshFarmers();
  }, [refreshFarmers]);

  const selectedFarmer = useMemo(
    () => farmers.find((f) => String(f.id) === String(selectedFarmerId)) || null,
    [farmers, selectedFarmerId]
  );

  return (
    <FarmerContext.Provider
      value={{
        farmers,
        selectedFarmerId,
        selectedFarmer,
        selectFarmer,
        refreshFarmers,
        loadingFarmers,
      }}
    >
      {children}
    </FarmerContext.Provider>
  );
}

export function useFarmer() {
  const ctx = useContext(FarmerContext);
  if (!ctx) {
    throw new Error('useFarmer must be used within a FarmerProvider');
  }
  return ctx;
}
