const API_BASE = 'http://localhost:8000/api';

export const api = {
  async uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE}/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to upload file.');
    }

    return response.json();
  },

  async query(queryString, topK = 5, weights = { semantic: 1.0, structure: 0.0, parameter: 0.0 }, qaOptions = {}) {
    const response = await fetch(`${API_BASE}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: queryString,
        topK,
        weights,
        qaOptions,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to execute query.');
    }

    return response.json();
  },

  async getAnalytics() {
    const response = await fetch(`${API_BASE}/analytics`);
    if (!response.ok) {
      throw new Error('Failed to retrieve system analytics.');
    }
    return response.json();
  },

  async getSummary() {
    const response = await fetch(`${API_BASE}/analytics/summary`);
    if (!response.ok) {
      throw new Error('Failed to retrieve dataset summary.');
    }
    return response.json();
  },

  async clearDatabase() {
    const response = await fetch(`${API_BASE}/analytics/clear`, {
      method: 'POST',
    });
    if (!response.ok) {
      throw new Error('Failed to reset vector database.');
    }
    return response.json();
  },

  async getAIStatus() {
    const response = await fetch(`${API_BASE}/ai/model/status`);
    if (!response.ok) {
      throw new Error('Failed to retrieve AI model status.');
    }
    return response.json();
  },

  async trainAI(config) {
    const response = await fetch(`${API_BASE}/ai/train`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(config),
    });
    if (!response.ok) {
      throw new Error('Failed to start AI training.');
    }
    return response.json();
  },

  async evaluateAI(datasetType) {
    const response = await fetch(`${API_BASE}/ai/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ datasetType }),
    });
    if (!response.ok) {
      throw new Error('Failed to run AI evaluation.');
    }
    return response.json();
  },

  async predictAI(datasetType) {
    const response = await fetch(`${API_BASE}/ai/predict-dataset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ datasetType }),
    });
    if (!response.ok) {
      throw new Error('Failed to run AI predictions.');
    }
    return response.json();
  },
};

