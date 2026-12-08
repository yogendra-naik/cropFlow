import api from './api';

export const SUPPORTED_TALUKS = [
  { value: 'Sagara', label: 'Sagara (Shivamogga)' },
  { value: 'Bengaluru North', label: 'Bengaluru North (Bengaluru Urban)' },
];

export const getFarms = async () => {
  const { data } = await api.get('/farms');
  return Array.isArray(data) ? data : [];
};

export const createFarm = async (payload) => {
  const { data } = await api.post('/farms', payload);
  return data;
};
