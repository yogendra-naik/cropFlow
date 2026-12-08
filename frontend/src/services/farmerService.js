import api from './api';

export const getFarmers = async () => {
  const { data } = await api.get('/farmers');
  return Array.isArray(data) ? data : [];
};

export const createFarmer = async (payload) => {
  const { data } = await api.post('/farmers', payload);
  return data;
};
