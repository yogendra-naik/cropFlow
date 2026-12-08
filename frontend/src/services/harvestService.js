import api from './api';

export const predictHarvestDate = async (payload) => {
  const { data } = await api.post('/predict-harvest-date', payload);
  return data;
};
