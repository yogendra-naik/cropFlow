import api from './api';

export const STORAGE_METHODS = [
  { value: 'traditional', label: 'Traditional' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'cold storage', label: 'Cold Storage' },
  { value: 'refrigerated storage', label: 'Refrigerated Storage' },
];

export const PACKAGING_TYPES = [
  { value: 'gunny bags', label: 'Gunny Bags' },
  { value: 'plastic crates', label: 'Plastic Crates' },
  { value: 'mesh bags', label: 'Mesh Bags' },
  { value: 'cardboard boxes', label: 'Cardboard Boxes' },
  { value: 'loose storage', label: 'Loose Storage' },
  { value: 'other', label: 'Other' },
];

export const getLossPredictions = async () => {
  const { data } = await api.get('/loss-predictions');
  return Array.isArray(data) ? data : [];
};

export const predictPostHarvestLoss = async (payload) => {
  const { data } = await api.post('/predict-post-harvest-loss', payload);
  return data;
};
