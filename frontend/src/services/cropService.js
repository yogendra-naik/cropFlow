import api from './api';

export const SUPPORTED_CROPS = {
  Ragi: ['Standard'],
  Maize: ['Standard'],
  Rice: ['Short Duration', 'Medium Duration'],
  Groundnut: ['Standard'],
  Sugarcane: ['Standard'],
  Tomato: ['Standard'],
  Onion: ['Standard'],
  'Tur dal': ['Medium Duration'],
};

export const getCropBatches = async () => {
  const { data } = await api.get('/crop-batches');
  return Array.isArray(data) ? data : [];
};

export const createCropBatch = async (payload) => {
  const { data } = await api.post('/crop-batches', payload);
  return data;
};
