import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Replace with your local IP for physical device testing
// Use 10.0.2.2 for Android Emulator
const BASE_URL = 'http://192.168.1.10:8000';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000, // Increased to 30s for AI processing
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

export const fixImageUrl = (url) => {
  if (!url) return 'https://via.placeholder.com/150';
  if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.startsWith('http://192.168.1.12') || url.startsWith('http://192.168.1.7')) {
    return url.replace(/http:\/\/(127\.0\.0\.1|localhost|192\.168\.1\.12|192\.168\.1\.7):8000/, BASE_URL);
  }
  return url;
};

// Improved interceptors with logging
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('userToken');
    if (token) {
      config.headers.Authorization = `Token ${token}`;
    }
    console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('[API Request Error]', error);
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error(`[API Response Error] ${error.config?.method?.toUpperCase()} ${error.config?.url}:`, error.message);
    return Promise.reject(error);
  }
);

export const login = async (email, password) => {
  const response = await api.post('/users/login/', { email, password });
  return response.data;
};

export const getAvailableMissions = async () => {
  const response = await api.get('/api/orders/transporter/available-missions/');
  return response.data;
};

export const getTransporterMissions = async () => {
  const response = await api.get('/api/orders/transporter/missions/');
  return response.data;
};

export const getMissionDetails = async (orderId) => {
  const response = await api.get(`/api/orders/transporter/missions/${orderId}/`);
  return response.data;
};

export const acceptMission = async (orderId) => {
  const response = await api.post(`/api/orders/transporter/accept-mission/${orderId}/`);
  return response.data;
};

export const markAsDelivered = async (orderId) => {
  const response = await api.post(`/api/orders/transporter/mark-delivered/${orderId}/`);
  return response.data;
};

export const updateLocation = async (lat, lng) => {
  // This endpoint might need to be created in the backend
  const response = await api.post('/api/orders/transporter/update-location/', { lat, lng });
  return response.data;
};

export const getTransporterStats = async () => {
  const response = await api.get('/api/orders/transporter/stats/');
  return response.data;
};

export const getUserProfile = async () => {
  const response = await api.get('/users/profile/manage/');
  return response.data;
};

export const updateUserProfile = async (formData) => {
  const response = await api.post('/users/profile/manage/', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const updatePushToken = async (token) => {
  const response = await api.patch('/users/profile/manage/', { expo_push_token: token });
  return response.data;
};

export const getNotifications = async () => {
  const response = await api.get('/api/notifications/');
  return response.data;
};

export const markNotificationAsRead = async (id) => {
  const response = await api.patch(`/api/notifications/${id}/read/`);
  return response.data;
};

// --- Buyer API Endpoints ---
export const searchProducts = async (query = '') => {
  const response = await api.get(`/api/products/search/?q=${query}`);
  return response.data;
};

export const getBuyerOrders = async () => {
  const response = await api.get('/api/orders/buyer/orders/');
  return response.data;
};

export const getBuyerStats = async () => {
  const response = await api.get('/api/orders/buyer-stats/');
  return response.data;
};

export const placeOrder = async (orderData) => {
  const response = await api.post('/api/orders/place/', orderData);
  return response.data;
};

// --- IoT / Livestock API Endpoints ---
export const getAnimals = async () => {
  const response = await api.get('/api/iot/animals/');
  return response.data;
};

export const registerAnimal = async (animalData) => {
  const response = await api.post('/api/iot/animals/', animalData);
  return response.data;
};

export const getAnimalByRfid = async (rfidTag) => {
  const response = await api.get(`/api/iot/animals/by-rfid/?rfid_tag=${rfidTag}`);
  return response.data;
};

// --- Farmer API Endpoints ---
export const getFarmerStats = async () => {
  const response = await api.get('/api/orders/farmer-stats/');
  return response.data;
};

export const getFarmerOrders = async () => {
  const response = await api.get('/api/orders/farmer/orders/');
  return response.data;
};

export const getFarmerProducts = async () => {
  const response = await api.get('/api/products/farmer/products/');
  return response.data;
};

export const getCategories = async () => {
  const response = await api.get('/api/products/categories/');
  return response.data;
};

export const getOfficialProducts = async () => {
  const response = await api.get('/api/products/official-prices/');
  return response.data;
};

export const addFarmerProduct = async (formData) => {
  const response = await api.post('/api/products/farmer/products/add/', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const updateFarmerProduct = async (id, formData) => {
  const response = await api.patch(`/api/products/farmer/products/${id}/update/`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const deleteFarmerProduct = async (id) => {
  const response = await api.delete(`/api/products/farmer/products/${id}/delete/`);
  return response.data;
};

// --- Complaints API Endpoints ---
export const getComplaints = async () => {
  const response = await api.get('/api/complaints/');
  return response.data;
};

export const createComplaint = async (data) => {
  const response = await api.post('/api/complaints/', data);
  return response.data;
};

// --- Chat AI API ---
export const chatWithAI = async (message, history = []) => {
  const response = await api.post('/api/chat/', { message, history });
  return response.data;
};

export const transcribeAudio = async (audioUri) => {
  const formData = new FormData();
  formData.append('audio', {
    uri: audioUri,
    name: 'voice.m4a',
    type: 'audio/m4a',
  });

  const response = await api.post('/api/chat/transcribe/', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export default api;

