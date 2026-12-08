import api from './api';

export const getSoilHealth = async (district, block, village) => {
  const { data } = await api.get(
    `/soil-health/${encodeURIComponent(district)}/${encodeURIComponent(block)}/${encodeURIComponent(village)}`
  );
  return data;
};

export const getCropRecommendations = async (payload) => {
  const { data } = await api.post('/crop-recommendations', payload);
  return data;
};
