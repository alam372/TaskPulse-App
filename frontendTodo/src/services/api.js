// Industry Standard Modular API Service Layer
const API_BASE_URL = 'http://localhost:8000';

export const logout = async () => {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch (e) {
    // Ignore network error on logout
  }
};

const getHeaders = (isFormData = false) => {
  const headers = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
};

const handleResponse = async (response) => {
  if (response.status === 401) {
    window.dispatchEvent(new Event('auth-unauthorized'));
  }

  if (response.status === 204) {
    return true;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg = data.detail || 'An unexpected error occurred';
    throw new Error(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
  }
  return data;
};

export const authAPI = {
  login: async (username, password) => {
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    const response = await fetch(`${API_BASE_URL}/auth/token`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });
    return await handleResponse(response);
  },

  register: async (userData) => {
    const response = await fetch(`${API_BASE_URL}/auth/`, {
      method: 'POST',
      credentials: 'include',
      headers: getHeaders(),
      body: JSON.stringify({
        email: userData.email,
        username: userData.username,
        first_name: userData.first_name || userData.firstName,
        last_name: userData.last_name || userData.lastName,
        hashed_password: userData.hashed_password || userData.password,
        is_active: true,
        role: userData.role || 'user',
      }),
    });
    return await handleResponse(response);
  },

  logout,
};

export const todosAPI = {
  getTodos: async () => {
    const response = await fetch(`${API_BASE_URL}/todos/`, {
      method: 'GET',
      credentials: 'include',
      headers: getHeaders(),
    });
    return await handleResponse(response);
  },

  createTodo: async (todoData) => {
    const response = await fetch(`${API_BASE_URL}/todos/create-todo`, {
      method: 'POST',
      credentials: 'include',
      headers: getHeaders(),
      body: JSON.stringify({
        title: todoData.title,
        description: todoData.description,
        priority: parseInt(todoData.priority),
        complete: todoData.complete || false,
      }),
    });
    return await handleResponse(response);
  },

  updateTodo: async (id, todoData) => {
    const response = await fetch(`${API_BASE_URL}/todos/update-todo/${id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: getHeaders(),
      body: JSON.stringify({
        title: todoData.title,
        description: todoData.description,
        priority: parseInt(todoData.priority),
        complete: todoData.complete || false,
      }),
    });
    return await handleResponse(response);
  },

  deleteTodo: async (id) => {
    const response = await fetch(`${API_BASE_URL}/todos/delete-todo/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getHeaders(),
    });
    return await handleResponse(response);
  },
};
