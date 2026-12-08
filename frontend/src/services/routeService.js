import api from './api';

export const getRoutes = async () => {
  const { data } = await api.get('/routes');
  return Array.isArray(data) ? data : [];
};

export const getRecommendations = async () => {
  const { data } = await api.get('/recommendations');
  return Array.isArray(data) ? data : [];
};

export const generateRecommendations = async (farmerId) => {
  const { data } = await api.post('/generate-recommendations', { farmer_id: farmerId });
  return data;
};

export const generateRoutes = async (farmerId) => {
  const { data } = await api.post('/generate-routes', { farmer_id: farmerId }, { timeout: 60000 });
  return data;
};
