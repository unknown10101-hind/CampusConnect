import { apiClient, setCsrfToken } from './api';
import {
  mapClaimFromApi,
  mapCommentFromApi,
  mapLogFromApi,
  mapMatchFromApi,
  mapNotificationFromApi,
  mapReportFromApi,
  mapUserFromApi,
} from './mappers';
import {
  SEED_ACTIVITY_LOGS,
  SEED_CLAIMS,
  SEED_COMMENTS,
  SEED_MATCHES,
  SEED_MONTHLY_CHART,
  SEED_NOTIFICATIONS,
  SEED_PLATFORM_SETTINGS,
  SEED_REPORTS,
  SEED_USER_ACTIVITY_CHART,
  SEED_USERS,
} from './seedData';

export const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK_DATA === 'true';

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

export const authService = {
  async login({ email, password }) {
    if (!USE_MOCK_DATA) {
      const { data } = await apiClient.post('/auth/login', { email, password });
      if (data.csrfToken) setCsrfToken(data.csrfToken);
      return { user: mapUserFromApi(data.user) };
    }
    await delay(260);
    const normalized = email.trim().toLowerCase();
    const matched = SEED_USERS.find((u) => u.email.toLowerCase() === normalized);
    if (matched) {
      if (matched.status === 'Suspended') {
        throw new Error('This account has been suspended. Contact Campus Safety.');
      }
      return { user: matched };
    }
    throw new Error('Invalid email or password.');
  },

  async register(payload) {
    if (!USE_MOCK_DATA) {
      const { data } = await apiClient.post('/auth/register', payload);
      if (data.csrfToken) setCsrfToken(data.csrfToken);
      return { user: mapUserFromApi(data.user) };
    }
    await delay(300);
    const newUser = {
      id: `usr-${Date.now().toString().slice(-4)}`,
      name: payload.name,
      email: payload.email,
      studentId: payload.studentId || 'CC-2026-9001',
      department: payload.department || 'General Studies',
      role: 'student',
      status: 'Active',
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    return { user: newUser };
  },

  async getMe() {
    if (USE_MOCK_DATA) return null;
    const { data } = await apiClient.get('/auth/me');
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    return mapUserFromApi(data.user);
  },

  async logout() {
    if (!USE_MOCK_DATA) {
      await apiClient.post('/auth/logout').catch(() => {});
    }
    setCsrfToken(null);
  },
};

export const userService = {
  async getProfile() {
    if (USE_MOCK_DATA) return null;
    const { data } = await apiClient.get('/users/profile');
    return mapUserFromApi(data.user);
  },

  async updateProfile(payload) {
    if (USE_MOCK_DATA) return payload;
    let body = payload;
    let headers = {};

    if (payload.profileImageFile) {
      const formData = new FormData();
      const fields = ['name', 'studentId', 'department', 'course', 'semester', 'phone', 'bio'];
      for (const field of fields) {
        if (payload[field] !== undefined) {
          formData.append(field, payload[field]);
        }
      }
      formData.append('profileImage', payload.profileImageFile);
      body = formData;
      headers = { 'Content-Type': 'multipart/form-data' };
    }

    const { data } = await apiClient.put('/users/profile', body, { headers });
    return mapUserFromApi(data.user);
  },

  async changePassword(payload) {
    if (USE_MOCK_DATA) return { success: true };
    const { data } = await apiClient.put('/users/change-password', payload);
    return data;
  },

  async fetchDashboard() {
    if (USE_MOCK_DATA) return null;
    const { data } = await apiClient.get('/users/dashboard');
    return {
      stats: data.stats,
      recentLost: (data.recentLost || []).map(mapReportFromApi),
      recentFound: (data.recentFound || []).map(mapReportFromApi),
      recentNotifications: (data.recentNotifications || []).map(mapNotificationFromApi),
      suggestedMatches: (data.suggestedMatches || []).map(mapMatchFromApi),
      weeklyActivity: data.weeklyActivity || [],
    };
  },

  async getMentionSuggestions(query = '') {
    if (USE_MOCK_DATA) return [];
    const { data } = await apiClient.get('/users/mention-suggestions', {
      params: { q: query },
    });
    return data.suggestions || [];
  },
};

export const reportsService = {
  async fetchInitialBundle({ isAdmin = false } = {}) {
    if (!USE_MOCK_DATA) {
      const [dashboardData, myReportsRes, claimsRes, notificationsRes] = await Promise.all([
        userService.fetchDashboard(),
        apiClient.get('/reports/my-reports').then((r) => r.data.reports || []),
        apiClient.get('/claims/my-claims').then((r) => r.data.claims || []),
        apiClient.get('/notifications').then((r) => r.data.notifications || []),
      ]);

      const myReports = myReportsRes.map(mapReportFromApi);
      let mappedClaims = claimsRes.map(mapClaimFromApi);
      const mappedNotifications = notificationsRes.map(mapNotificationFromApi);

      let mappedUsers = [];
      let mappedMatches = dashboardData?.suggestedMatches || [];
      let mappedComments = [];
      let mappedLogs = [];
      let monthlyChart = [];
      let adminDashboard = null;
      let allReports = [...(dashboardData?.recentLost || []), ...(dashboardData?.recentFound || [])];

      if (isAdmin) {
        const [
          dashData,
          usersData,
          adminReportsData,
          matchesData,
          adminClaimsData,
          adminCommentsData,
          logsData,
        ] = await Promise.all([
          apiClient.get('/admin/dashboard').then((r) => r.data).catch(() => null),
          apiClient.get('/admin/users').then((r) => r.data.users || []).catch(() => []),
          apiClient.get('/admin/reports').then((r) => r.data.reports || []).catch(() => []),
          apiClient.get('/admin/matches').then((r) => r.data.matches || []).catch(() => []),
          apiClient.get('/admin/claims').then((r) => r.data.claims || []).catch(() => []),
          apiClient.get('/admin/comments').then((r) => r.data.comments || []).catch(() => []),
          apiClient.get('/admin/logs').then((r) => r.data.logs || []).catch(() => []),
        ]);

        mappedUsers = usersData.map(mapUserFromApi);
        if (adminReportsData.length > 0) {
          allReports = adminReportsData.map(mapReportFromApi);
        }
        mappedMatches = matchesData.map(mapMatchFromApi);
        if (adminClaimsData.length > 0) {
          mappedClaims = adminClaimsData.map(mapClaimFromApi);
        }
        mappedComments = adminCommentsData.map(mapCommentFromApi);
        mappedLogs = logsData.map(mapLogFromApi);
        monthlyChart = dashData?.monthlyChart || [];
        adminDashboard = dashData
          ? {
              stats: dashData.stats,
              monthlyChart: dashData.monthlyChart || [],
              categoryDistribution: dashData.categoryDistribution || [],
              recentLogs: (dashData.recentLogs || []).map(mapLogFromApi),
              aiPipeline: dashData.aiPipeline || null,
            }
          : null;
      }

      return {
        reports: allReports,
        myReports,
        dashboard: dashboardData,
        adminDashboard,
        matches: mappedMatches,
        claims: mappedClaims,
        notifications: mappedNotifications,
        comments: mappedComments,
        users: mappedUsers,
        logs: mappedLogs,
        settings: {},
        monthlyChart,
        userActivityChart: dashboardData?.weeklyActivity || [],
      };
    }

    await delay(250);
    return {
      reports: structuredClone(SEED_REPORTS),
      myReports: structuredClone(SEED_REPORTS),
      dashboard: null,
      matches: structuredClone(SEED_MATCHES),
      claims: structuredClone(SEED_CLAIMS),
      notifications: structuredClone(SEED_NOTIFICATIONS),
      comments: structuredClone(SEED_COMMENTS),
      users: structuredClone(SEED_USERS),
      logs: structuredClone(SEED_ACTIVITY_LOGS),
      settings: structuredClone(SEED_PLATFORM_SETTINGS),
      monthlyChart: structuredClone(SEED_MONTHLY_CHART),
      userActivityChart: structuredClone(SEED_USER_ACTIVITY_CHART),
    };
  },

  async searchReports(params = {}) {
    if (USE_MOCK_DATA) {
      return { reports: [], total: 0, page: 1, totalPages: 1 };
    }
    const { data } = await apiClient.get('/reports', { params });
    return {
      reports: (data.reports || []).map(mapReportFromApi),
      total: data.total || 0,
      page: data.page || 1,
      totalPages: data.totalPages || 1,
    };
  },

  async fetchReportDetails(reportId) {
    if (USE_MOCK_DATA) return null;
    const { data } = await apiClient.get(`/reports/${reportId}`);
    return {
      report: mapReportFromApi(data.report),
      matches: (data.matches || []).map(mapMatchFromApi),
      comments: (data.comments || []).map(mapCommentFromApi),
    };
  },

  async createReport(payload) {
    if (!USE_MOCK_DATA) {
      const endpoint = payload.type === 'found' ? '/reports/found' : '/reports/lost';
      let requestBody;
      let headers = {};

      if (payload.imageFile) {
        const formData = new FormData();
        formData.append('itemName', payload.itemName);
        formData.append('category', payload.category);
        formData.append('description', payload.description);
        formData.append('location', payload.location);
        formData.append('date', payload.date);
        formData.append('approximateTime', payload.time);
        formData.append('image', payload.imageFile);
        requestBody = formData;
        headers = { 'Content-Type': 'multipart/form-data' };
      } else {
        requestBody = {
          itemName: payload.itemName,
          category: payload.category,
          description: payload.description,
          location: payload.location,
          date: payload.date,
          approximateTime: payload.time,
        };
      }

      const { data } = await apiClient.post(endpoint, requestBody, { headers });
      return mapReportFromApi(data.report);
    }
    await delay(250);
    return payload;
  },

  async updateReport(reportId, payload) {
    if (!USE_MOCK_DATA) {
      let requestBody;
      let headers = {};

      if (payload.imageFile) {
        const formData = new FormData();
        for (const [key, val] of Object.entries(payload)) {
          if (key === 'imageFile') continue;
          if (val !== undefined) {
            formData.append(key === 'time' ? 'approximateTime' : key, val);
          }
        }
        formData.append('image', payload.imageFile);
        requestBody = formData;
        headers = { 'Content-Type': 'multipart/form-data' };
      } else {
        requestBody = { ...payload };
        if (payload.time !== undefined) {
          requestBody.approximateTime = payload.time;
          delete requestBody.time;
        }
      }

      const { data } = await apiClient.put(`/reports/${reportId}`, requestBody, { headers });
      return mapReportFromApi(data.report);
    }
    await delay(150);
    return { id: reportId, ...payload };
  },

  async updateReportStatus(reportId, status) {
    return this.updateReport(reportId, { status });
  },

  async deleteReport(reportId) {
    if (!USE_MOCK_DATA) {
      await apiClient.delete(`/reports/${reportId}`);
    }
    await delay(150);
    return { id: reportId };
  },

  async flagReport(reportId, reason) {
    if (USE_MOCK_DATA) return { success: true };
    const { data } = await apiClient.post(`/reports/${reportId}/flag`, { reason });
    return {
      ...data,
      report: data.report ? mapReportFromApi(data.report) : null,
    };
  },

  async submitClaim(payload) {
    if (!USE_MOCK_DATA) {
      let body;
      let headers = {};

      if (Array.isArray(payload.proofFiles) && payload.proofFiles.length > 0) {
        const formData = new FormData();
        formData.append('reportId', payload.reportId);
        formData.append('explanation', payload.ownerNotes);
        if (payload.identifyingDetails) {
          formData.append('identifyingDetails', payload.identifyingDetails);
        }
        for (const file of payload.proofFiles) {
          formData.append('proofImages', file);
        }
        body = formData;
        headers = { 'Content-Type': 'multipart/form-data' };
      } else {
        body = {
          reportId: payload.reportId,
          explanation: payload.ownerNotes,
          identifyingDetails: payload.identifyingDetails || '',
        };
      }

      const { data } = await apiClient.post('/claims', body, { headers });
      return mapClaimFromApi(data.claim);
    }
    await delay(200);
    return payload;
  },

  async updateClaimStatus(claimId, status, adminNotes = '', handoverVerified) {
    if (!USE_MOCK_DATA) {
      const payload = { status, adminNotes };
      if (handoverVerified !== undefined) payload.handoverVerified = handoverVerified;
      const { data } = await apiClient.put(`/claims/${claimId}/review`, payload);
      return mapClaimFromApi(data.claim);
    }
    await delay(150);
    return { id: claimId, status, handoverVerified: Boolean(handoverVerified) };
  },

  async updateMatchStatus(matchId, status) {
    if (!USE_MOCK_DATA) {
      const { data } = await apiClient.put(`/admin/matches/${matchId}`, { status });
      return mapMatchFromApi(data.match);
    }
    await delay(150);
    return { id: matchId, status };
  },

  async runAiMatchScan() {
    if (USE_MOCK_DATA) {
      return { processed: 0, matchesCreated: 0, failed: 0 };
    }
    const { data } = await apiClient.post('/admin/matches/scan');
    return data;
  },

  async postComment(payload) {
    if (!USE_MOCK_DATA) {
      const { data } = await apiClient.post('/comments', {
        reportId: payload.reportId,
        content: payload.content,
      });
      return mapCommentFromApi(data.comment);
    }
    await delay(150);
    return payload;
  },

  async deleteComment(commentId) {
    if (!USE_MOCK_DATA) {
      await apiClient.delete(`/comments/${commentId}`);
    }
    return { id: commentId };
  },

  async reportComment(commentId, reason) {
    if (USE_MOCK_DATA) return { success: true };
    const { data } = await apiClient.post(`/comments/${commentId}/report`, { reason });
    return {
      ...data,
      comment: data.comment ? mapCommentFromApi(data.comment) : null,
    };
  },

  async moderateComment(commentId, action) {
    if (USE_MOCK_DATA) return { id: commentId, action };
    if (action === 'delete') {
      await apiClient.delete(`/comments/${commentId}`);
      return { id: commentId, deleted: true };
    }
    const status = action === 'approve' ? 'Approved' : 'Flagged';
    const { data } = await apiClient.put(`/comments/${commentId}/moderate`, { status });
    return mapCommentFromApi(data.comment);
  },

  async markNotificationRead(id) {
    if (USE_MOCK_DATA) return { id, read: true };
    const { data } = await apiClient.put(`/notifications/${id}/read`);
    return mapNotificationFromApi(data.notification);
  },

  async markAllNotificationsRead() {
    if (USE_MOCK_DATA) return { success: true };
    const { data } = await apiClient.put('/notifications/read-all');
    return data;
  },

  async updateUserAccount(userId, updates) {
    if (USE_MOCK_DATA) return { id: userId, ...updates };
    const payload = {};
    if (updates.status !== undefined) payload.accountStatus = updates.status;
    if (updates.role !== undefined) payload.role = updates.role === 'admin' ? 'admin' : 'user';
    const { data } = await apiClient.put(`/admin/users/${userId}`, payload);
    return mapUserFromApi(data.user);
  },
};
