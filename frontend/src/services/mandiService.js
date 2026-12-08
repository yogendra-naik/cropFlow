import api from './api';

export const getMarkets = async () => {
  const { data } = await api.get('/markets');
  return Array.isArray(data) ? data : [];
};

export const getMarketPrices = async () => {
  const { data } = await api.get('/market-prices');
  return Array.isArray(data) ? data : [];
};

export const importMandiPrices = async () => {
  const { data } = await api.post('/import-mandi-prices', {}, { timeout: 120000 });
  return data;
};
