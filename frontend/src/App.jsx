import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { FarmerProvider } from './context/FarmerContext';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import Farms from './pages/Farms';
import Crops from './pages/Crops';
import Weather from './pages/Weather';
import HarvestPrediction from './pages/HarvestPrediction';
import LossEstimation from './pages/LossEstimation';
import Mandi from './pages/Mandi';
import Recommendations from './pages/Recommendations';
import RouteTransport from './pages/RouteTransport';
import SoilHealth from './pages/SoilHealth';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

export default function App() {
  return (
    <FarmerProvider>
      <BrowserRouter>
        <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/farms" element={<Farms />} />
          <Route path="/crops" element={<Crops />} />
          <Route path="/weather" element={<Weather />} />
          <Route path="/harvest-prediction" element={<HarvestPrediction />} />
          <Route path="/loss-estimation" element={<LossEstimation />} />
          <Route path="/mandi" element={<Mandi />} />
          <Route path="/recommendations" element={<Recommendations />} />
          <Route path="/routes" element={<RouteTransport />} />
          <Route path="/soil-health" element={<SoilHealth />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        </Routes>
      </BrowserRouter>
    </FarmerProvider>
  );
}
