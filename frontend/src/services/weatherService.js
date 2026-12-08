import api from './api';

export const getWeatherRecords = async () => {
  const { data } = await api.get('/weather');
  return Array.isArray(data) ? data : [];
};

export const fetchWeatherByLocation = async (location) => {
  const { data } = await api.post(`/weather/${encodeURIComponent(location)}`);
  return data;
};
