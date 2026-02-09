// API Service Layer for Flowqet
// Base URL: https://flowqet.crafttori.com/api

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://flowqet.crafttori.com/api';

interface ApiResponse<T> {
  data?: T;
  error?: string;
  success?: boolean;
}

class ApiService {
  private getAuthToken(): string | null {
    return localStorage.getItem('authToken');
  }

  private setAuthToken(token: string): void {
    localStorage.setItem('authToken', token);
  }

  private removeAuthToken(): void {
    localStorage.removeItem('authToken');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}/${endpoint}`;
    // Always get fresh token from localStorage
    const token = localStorage.getItem('authToken');
    
    // Build headers object - start with existing headers from options
    const existingHeaders = (options.headers as Record<string, string>) || {};
    
    // Create new headers object, excluding Authorization if no token
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    // Copy existing headers (except Authorization)
    Object.keys(existingHeaders).forEach(key => {
      if (key.toLowerCase() !== 'authorization') {
        headers[key] = existingHeaders[key];
      }
    });
    
    // Add Authorization header if token exists
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    const config: RequestInit = {
      ...options,
      headers: headers as HeadersInit,
    };

    try {
      const response = await fetch(url, config);
      
      if (response.status === 401) {
        // Token expired or invalid
        this.removeAuthToken();
        localStorage.removeItem("authState");
        // Only redirect if not already on login page
        if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
          window.location.href = '/login';
        }
        const errorData = await response.json().catch(() => ({ error: 'Unauthorized' }));
        throw new Error(errorData.error || errorData.message || 'Unauthorized - Please login again');
      }
      
      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Request failed' }));
        throw new Error(error.error || error.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error: any) {
      // Don't log 401 errors as they're expected when not authenticated
      // Check both message and status code
      const isUnauthorized = 
        error?.message?.includes('Unauthorized') || 
        error?.message?.includes('401') ||
        error?.status === 401 ||
        (error?.response && error.response.status === 401);
      
      if (!isUnauthorized) {
        console.error(`API Error (${endpoint}):`, error);
      }
      throw error;
    }
  }

  // Users
  async getUsers(): Promise<any[]> {
    // SECURITY: Don't make request if no token exists
    const token = this.getAuthToken();
    if (!token) {
      throw new Error('Unauthorized - No authentication token');
    }
    return this.request<any[]>('users');
  }

  async createUser(user: any): Promise<any> {
    return this.request<any>('users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
  }

  async updateUser(user: any): Promise<any> {
    return this.request<any>('users', {
      method: 'PUT',
      body: JSON.stringify(user),
    });
  }

  async uploadProfileImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('image', file);

    const token = this.getAuthToken();
    const url = `${API_BASE_URL}/users/upload-avatar`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: token ? {
          'Authorization': `Bearer ${token}`,
        } : {},
        body: formData,
      });

      if (response.status === 401) {
        this.removeAuthToken();
        localStorage.removeItem("authState");
        if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
          window.location.href = '/login';
        }
        const errorData = await response.json().catch(() => ({ error: 'Unauthorized' }));
        throw new Error(errorData.error || errorData.message || 'Unauthorized - Please login again');
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error(error.error || error.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.url || data.avatarUrl || '';
    } catch (error: any) {
      console.error('Image upload error:', error);
      throw error;
    }
  }

  async deleteUser(id: string, action: 'deactivate' | 'delete' = 'deactivate', reason?: string): Promise<void> {
    return this.request<void>(`users/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ action, reason }),
    });
  }

  async getAuditLogs(params?: {
    actionType?: string;
    entityType?: string;
    entityId?: string;
    performedBy?: string;
    targetUserId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: any[]; total: number; limit: number; offset: number }> {
    const queryParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          queryParams.append(key, String(value));
        }
      });
    }
    const query = queryParams.toString();
    return this.request(`audit${query ? `?${query}` : ''}`);
  }

  // Projects
  async getProjects(): Promise<any[]> {
    return this.request<any[]>('projects');
  }

  async createProject(project: any): Promise<any> {
    return this.request<any>('projects', {
      method: 'POST',
      body: JSON.stringify(project),
    });
  }

  async updateProject(project: any): Promise<any> {
    return this.request<any>('projects', {
      method: 'PUT',
      body: JSON.stringify(project),
    });
  }

  async deleteProject(id: string): Promise<void> {
    return this.request<void>(`projects/${id}`, {
      method: 'DELETE',
    });
  }

  // Tickets
  async getTickets(): Promise<any[]> {
    return this.request<any[]>('tickets');
  }

  async createTicket(ticket: any): Promise<any> {
    return this.request<any>('tickets', {
      method: 'POST',
      body: JSON.stringify(ticket),
    });
  }

  async updateTicket(ticket: any): Promise<any> {
    return this.request<any>('tickets', {
      method: 'PUT',
      body: JSON.stringify(ticket),
    });
  }

  async deleteTicket(id: string): Promise<void> {
    return this.request<void>(`tickets/${id}`, {
      method: 'DELETE',
    });
  }

  // Teams
  async getTeams(): Promise<any[]> {
    return this.request<any[]>('teams');
  }

  // Comments
  async getComments(ticketId?: string): Promise<any[]> {
    const endpoint = ticketId ? `comments?ticketId=${ticketId}` : 'comments';
    return this.request<any[]>(endpoint);
  }

  async createComment(comment: any): Promise<any> {
    return this.request<any>('comments', {
      method: 'POST',
      body: JSON.stringify(comment),
    });
  }

  // Auth
  async verifyToken(): Promise<{ success: boolean; user?: any; error?: string }> {
    try {
      const result = await this.request<{ success: boolean; user?: any; error?: string }>('auth/verify', {
        method: 'GET',
      });
      return result;
    } catch (error: any) {
      // Extract the actual error message from the API response
      let errorMessage = 'Token verification failed';
      if (error?.message) {
        errorMessage = error.message;
      } else if (error?.error) {
        errorMessage = error.error;
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      return { success: false, error: errorMessage };
    }
  }

  async loginWithPin(email: string, pin: string): Promise<{ success: boolean; user?: any; token?: string; error?: string }> {
    try {
      const result = await this.request<{ success: boolean; user?: any; token?: string; error?: string }>('auth/login-pin', {
        method: 'POST',
        body: JSON.stringify({ email, pin }),
      });
      
      if (result.success && result.token) {
        this.setAuthToken(result.token);
      }
      
      return result;
    } catch (error: any) {
      let errorMessage = 'PIN login failed';
      if (error?.message) {
        errorMessage = error.message;
      } else if (error?.error) {
        errorMessage = error.error;
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      return { success: false, error: errorMessage };
    }
  }

  async login(email: string, password: string): Promise<{ success: boolean; user?: any; token?: string; error?: string }> {
    try {
      const result = await this.request<{ success: boolean; user?: any; token?: string; error?: string }>('auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      
      if (result.success && result.token) {
        this.setAuthToken(result.token);
      }
      
      return result;
    } catch (error: any) {
      // Extract the actual error message from the API response
      let errorMessage = 'Login failed';
      if (error?.message) {
        errorMessage = error.message;
      } else if (error?.error) {
        errorMessage = error.error;
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      return { success: false, error: errorMessage };
    }
  }

  logout(): void {
    this.removeAuthToken();
  }

  // Approve user
  async approveUser(userId: string): Promise<any> {
    return this.request<any>('users/approve', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  // Send leave letter email
  async sendLeaveLetter(data: {
    to: string;
    subject: string;
    letter: string;
    employeeName: string;
    employeeId?: string;
    designation?: string;
  }): Promise<any> {
    return this.request<any>('email/leave-letter', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Check if email exists (for forgot password)
  async checkEmail(email: string): Promise<{ success: boolean; error?: string; message?: string }> {
    return this.request<{ success: boolean; error?: string; message?: string }>('auth/check-email', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  // Reset password
  async resetPassword(email: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    return this.request<{ success: boolean; error?: string }>('auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, newPassword }),
    });
  }

  // Set PIN
  async setPin(pin: string): Promise<{ success: boolean; error?: string }> {
    return this.request<{ success: boolean; error?: string }>('auth/set-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  }

  // Verify PIN
  async verifyPin(pin: string): Promise<{ success: boolean; error?: string }> {
    return this.request<{ success: boolean; error?: string }>('auth/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  }

  // Password Change with OTP
  async sendPasswordOtp(): Promise<{ success: boolean; message?: string; error?: string }> {
    return this.request<{ success: boolean; message?: string; error?: string }>('auth/send-password-otp', {
      method: 'POST',
    });
  }

  async verifyPasswordOtp(otp: string): Promise<{ success: boolean; message?: string; error?: string }> {
    return this.request<{ success: boolean; message?: string; error?: string }>('auth/verify-password-otp', {
      method: 'POST',
      body: JSON.stringify({ otp }),
    });
  }

  async changePassword(otp: string, newPassword: string): Promise<{ success: boolean; message?: string; error?: string }> {
    return this.request<{ success: boolean; message?: string; error?: string }>('auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ otp, newPassword }),
    });
  }

  // Attendance
  async getAttendance(params?: {
    userId?: string;
    date?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any[]> {
    const queryParams = new URLSearchParams();
    if (params?.userId) queryParams.append('userId', params.userId);
    if (params?.date) queryParams.append('date', params.date);
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    
    const queryString = queryParams.toString();
    const endpoint = queryString ? `attendance?${queryString}` : 'attendance';
    return this.request<any[]>(endpoint);
  }

  async checkIn(location?: string, notes?: string): Promise<{ success: boolean; attendance?: any; error?: string }> {
    return this.request<{ success: boolean; attendance?: any; error?: string }>('attendance', {
      method: 'POST',
      body: JSON.stringify({ action: 'check-in', location, notes }),
    });
  }

  async checkOut(breakDuration?: number, location?: string): Promise<{ success: boolean; attendance?: any; error?: string }> {
    return this.request<{ success: boolean; attendance?: any; error?: string }>('attendance', {
      method: 'POST',
      body: JSON.stringify({ action: 'check-out', breakDuration, location }),
    });
  }

  async updateAttendance(attendance: any): Promise<{ success: boolean; attendance?: any; error?: string }> {
    return this.request<{ success: boolean; attendance?: any; error?: string }>('attendance', {
      method: 'PUT',
      body: JSON.stringify(attendance),
    });
  }

  async getAttendanceStats(params?: {
    userId?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    const queryParams = new URLSearchParams();
    if (params?.userId) queryParams.append('userId', params.userId);
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    
    const queryString = queryParams.toString();
    const endpoint = queryString ? `attendance/stats?${queryString}` : 'attendance/stats';
    return this.request<any>(endpoint);
  }

  // Chat/Messages
  async getConversations(): Promise<any[]> {
    return this.request<any[]>('messages');
  }

  async getMessages(userId?: string, groupId?: string, limit?: number, offset?: number): Promise<any[]> {
    const queryParams = new URLSearchParams();
    if (userId) queryParams.append('userId', userId);
    if (groupId) queryParams.append('groupId', groupId);
    if (limit) queryParams.append('limit', limit.toString());
    if (offset) queryParams.append('offset', offset.toString());
    return this.request<any[]>(`messages?${queryParams.toString()}`);
  }

  async sendMessage(recipientId?: string, groupId?: string, content: string = '', messageType: 'text' | 'emoji' | 'gif' | 'file' = 'text', filePath?: string, fileName?: string, fileSize?: number, mimeType?: string): Promise<any> {
    return this.request<any>('messages', {
      method: 'POST',
      body: JSON.stringify({ recipientId, groupId, content, messageType, filePath, fileName, fileSize, mimeType }),
    });
  }

  // Group Chats
  async getGroups(): Promise<any[]> {
    return this.request<any[]>('groups');
  }

  async getGroup(groupId: string): Promise<any> {
    return this.request<any>(`groups/${groupId}`);
  }

  async createGroup(name: string, description: string, memberIds: string[]): Promise<any> {
    return this.request<any>('groups', {
      method: 'POST',
      body: JSON.stringify({ name, description, memberIds }),
    });
  }

  async addGroupMember(groupId: string, userId: string): Promise<any> {
    return this.request<any>('groups/add-member', {
      method: 'POST',
      body: JSON.stringify({ groupId, userId }),
    });
  }

  // User Status
  async getUserStatus(userId?: string): Promise<any> {
    const endpoint = userId ? `user-status?userId=${userId}` : 'user-status';
    return this.request<any>(endpoint);
  }

  async updateUserStatus(status: 'online' | 'offline' | 'away' | 'out_of_office', statusMessage?: string): Promise<any> {
    return this.request<any>('user-status', {
      method: 'POST',
      body: JSON.stringify({ status, statusMessage }),
    });
  }

  async getOnlineUsers(): Promise<any[]> {
    return this.request<any[]>('user-status/all');
  }

  async uploadChatFile(file: File): Promise<{ success: boolean; fileName: string; filePath: string; fileSize: number; mimeType: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const token = this.getAuthToken();
    if (!token) {
      throw new Error('Unauthorized - No authentication token');
    }
    
    const url = `${API_BASE_URL}/messages/upload`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          // Don't set Content-Type - let browser set it with boundary for multipart/form-data
        },
        body: formData,
      });

      if (response.status === 401) {
        this.removeAuthToken();
        localStorage.removeItem("authState");
        if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
          window.location.href = '/login';
        }
        const errorData = await response.json().catch(() => ({ error: 'Unauthorized' }));
        throw new Error(errorData.error || errorData.message || 'Unauthorized - Please login again');
      }

      if (!response.ok) {
        let errorMessage = 'Upload failed';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (e) {
          errorMessage = `HTTP error! status: ${response.status}`;
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      
      // Validate response structure
      if (!data.success || !data.filePath) {
        throw new Error('Invalid response from server');
      }
      
      return data;
    } catch (error: any) {
      console.error('File upload error:', error);
      // Provide more helpful error messages
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        throw new Error('Network error. Please check your connection and try again.');
      }
      throw error;
    }
  }
}

export const apiService = new ApiService();

