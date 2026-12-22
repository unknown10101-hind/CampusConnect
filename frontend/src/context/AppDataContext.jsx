import React, { createContext, useCallback, useEffect, useState } from 'react';
import { reportsService, USE_MOCK_DATA } from '../services/campusService';
import { makeItemIllustration } from '../assets/logo';
import { useAuth } from '../hooks/useAuth';

export const AppDataContext = createContext(null);

export function AppDataProvider({ children }) {
  const { isAuthenticated, isAdmin, user } = useAuth();

  const [reports, setReports] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [dashboardStats, setDashboardStats] = useState(null);
  const [adminDashboard, setAdminDashboard] = useState(null);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [comments, setComments] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState({});
  const [monthlyChart, setMonthlyChart] = useState([]);
  const [userActivityChart, setUserActivityChart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) {
      setReports([]);
      setMyReports([]);
      setDashboardStats(null);
      setMatches([]);
      setClaims([]);
      setNotifications([]);
      setComments([]);
      setUsers([]);
      setLogs([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const bundle = await reportsService.fetchInitialBundle({ isAdmin });
      setReports(bundle.reports);
      setMyReports(bundle.myReports || []);
      setDashboardStats(bundle.dashboard);
      setAdminDashboard(bundle.adminDashboard || null);
      setMatches(bundle.matches);
      setClaims(bundle.claims);
      setNotifications(bundle.notifications);
      setComments(bundle.comments);
      setUsers(bundle.users);
      setLogs(bundle.logs);
      setSettings(bundle.settings);
      setMonthlyChart(bundle.monthlyChart);
      setUserActivityChart(bundle.userActivityChart);
    } catch (err) {
      setError(err.message || 'Failed to load CampusConnect data.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isAdmin, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const appendLog = useCallback((actor, role, action, target, severity = 'Info') => {
    setLogs((prev) => [
      {
        id: `log-${Date.now().toString().slice(-5)}`,
        actor,
        role,
        action,
        target,
        severity,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  }, []);

  const createReport = useCallback(
    async (formValues, currentUser) => {
      if (!USE_MOCK_DATA) {
        const created = await reportsService.createReport(formValues);
        setReports((prev) => [created, ...prev]);
        setMyReports((prev) => [created, ...prev]);
        setDashboardStats((prev) =>
          prev
            ? {
                ...prev,
                stats: {
                  ...prev.stats,
                  totalLost:
                    created.type === 'lost' ? (prev.stats.totalLost || 0) + 1 : prev.stats.totalLost,
                  totalFound:
                    created.type === 'found'
                      ? (prev.stats.totalFound || 0) + 1
                      : prev.stats.totalFound,
                },
                recentLost:
                  created.type === 'lost'
                    ? [created, ...(prev.recentLost || [])].slice(0, 3)
                    : prev.recentLost,
                recentFound:
                  created.type === 'found'
                    ? [created, ...(prev.recentFound || [])].slice(0, 3)
                    : prev.recentFound,
              }
            : prev
        );
        return created;
      }

      const newReport = {
        id: `rep-${Date.now().toString().slice(-4)}`,
        type: formValues.type,
        itemName: formValues.itemName.trim(),
        category: formValues.category,
        description: formValues.description.trim(),
        location: formValues.location,
        date: formValues.date,
        time: formValues.time,
        status: 'Open',
        reporterId: currentUser?.id || 'usr-101',
        reporterName: currentUser?.name || 'Campus Member',
        reporterEmail: currentUser?.email || 'student@campus.edu',
        imageUrl:
          formValues.imagePreview ||
          makeItemIllustration(
            formValues.itemName,
            formValues.type === 'lost' ? '#4F46E5' : '#16A34A',
            formValues.type === 'lost' ? '#EEF2FF' : '#DCFCE7'
          ),
        createdAt: new Date().toISOString(),
        views: 1,
        aiTags: [],
      };

      await reportsService.createReport(newReport);
      setReports((prev) => [newReport, ...prev]);
      setMyReports((prev) => [newReport, ...prev]);
      appendLog(
        newReport.reporterName,
        currentUser?.role === 'admin' ? 'Admin' : 'Student',
        `Created ${newReport.type === 'lost' ? 'Lost' : 'Found'} Item report`,
        `${newReport.id} (${newReport.itemName})`,
        'Info'
      );

      return newReport;
    },
    [appendLog]
  );

  const updateReport = useCallback(async (reportId, payload) => {
    const updated = await reportsService.updateReport(reportId, payload);
    const applyUpdate = (list) =>
      list.map((r) => (r.id === reportId ? { ...r, ...updated } : r));
    setReports(applyUpdate);
    setMyReports(applyUpdate);
    return updated;
  }, []);

  const updateReportStatus = useCallback(
    async (reportId, status, actorName = 'Admin') => {
      const updated = await reportsService.updateReportStatus(reportId, status);
      const applyUpdate = (list) =>
        list.map((r) => (r.id === reportId ? { ...r, ...updated, status } : r));
      setReports(applyUpdate);
      setMyReports(applyUpdate);
      if (USE_MOCK_DATA) {
        appendLog(actorName, 'Admin', `Updated report status to ${status}`, reportId, 'Info');
      }
    },
    [appendLog]
  );

  const deleteReport = useCallback(
    async (reportId, actorName = 'Admin') => {
      await reportsService.deleteReport(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      setMyReports((prev) => prev.filter((r) => r.id !== reportId));
      setMatches((prev) =>
        prev.filter((m) => m.lostReportId !== reportId && m.foundReportId !== reportId)
      );
      if (USE_MOCK_DATA) {
        appendLog(actorName, 'Admin', 'Deleted report', reportId, 'Warning');
      }
    },
    [appendLog]
  );

  const flagReport = useCallback(async (reportId, reason) => {
    const res = await reportsService.flagReport(reportId, reason);
    if (res?.report) {
      const applyFlag = (list) =>
        list.map((r) => (r.id === reportId ? { ...r, ...res.report } : r));
      setReports(applyFlag);
      setMyReports(applyFlag);
    }
    return res;
  }, []);

  const submitClaim = useCallback(
    async ({ reportId, itemName, ownerNotes, identifyingDetails, proofFiles }, currentUser) => {
      if (!USE_MOCK_DATA) {
        const created = await reportsService.submitClaim({
          reportId,
          itemName,
          ownerNotes,
          identifyingDetails,
          proofFiles,
        });
        setClaims((prev) => [created, ...prev]);
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status: 'Claim Pending' } : r))
        );
        return created;
      }

      const code = `CC-VRF-${Math.floor(1000 + Math.random() * 9000)}`;
      const newClaim = {
        id: `clm-${Date.now().toString().slice(-4)}`,
        reportId,
        itemName,
        claimantId: currentUser?.id || 'usr-101',
        claimantName: currentUser?.name || 'Student',
        claimantEmail: currentUser?.email || 'student@campus.edu',
        ownerNotes: ownerNotes.trim(),
        identifyingDetails: identifyingDetails || '',
        status: 'Pending',
        submittedAt: new Date().toISOString(),
        verificationCode: code,
      };
      await reportsService.submitClaim(newClaim);
      setClaims((prev) => [newClaim, ...prev]);
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: 'Claim Pending' } : r))
      );
      appendLog(
        newClaim.claimantName,
        'Student',
        'Submitted ownership claim',
        `${newClaim.id} (${itemName})`,
        'Info'
      );
      return newClaim;
    },
    [appendLog]
  );

  const updateClaimStatus = useCallback(
    async (claimId, status, actorName = 'Admin', adminNotes = '', handoverVerified) => {
      const updated = await reportsService.updateClaimStatus(
        claimId,
        status,
        adminNotes,
        handoverVerified
      );
      let linkedReportId = updated?.reportId || null;
      setClaims((prev) =>
        prev.map((c) => {
          if (c.id === claimId) {
            linkedReportId = c.reportId;
            return { ...c, ...updated, status };
          }
          return c;
        })
      );
      const verifiedHandover =
        handoverVerified !== undefined ? Boolean(handoverVerified) : status === 'Completed';
      if (linkedReportId && verifiedHandover) {
        const applyRecovered = (list) =>
          list.map((r) => (r.id === linkedReportId ? { ...r, status: 'Recovered' } : r));
        setReports(applyRecovered);
        setMyReports(applyRecovered);
      }
      if (USE_MOCK_DATA) {
        appendLog(
          actorName,
          'Admin',
          `Updated claim status to ${status}`,
          claimId,
          status === 'Rejected' ? 'Warning' : 'Success'
        );
      }
    },
    [appendLog]
  );

  const updateMatchStatus = useCallback(
    async (matchId, status, actorName = 'Admin') => {
      await reportsService.updateMatchStatus(matchId, status);
      setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, status } : m)));
      if (USE_MOCK_DATA) {
        appendLog(actorName, 'Admin', `Marked AI match as ${status}`, matchId, 'Info');
      }
    },
    [appendLog]
  );

  const runAiScan = useCallback(async () => {
    if (USE_MOCK_DATA) return { processed: 0, matchesCreated: 0, failed: 0 };
    const summary = await reportsService.runAiMatchScan();
    await loadData();
    return summary;
  }, [loadData]);

  const addComment = useCallback(
    async ({ reportId, itemName, content }, currentUser) => {
      if (!USE_MOCK_DATA) {
        const created = await reportsService.postComment({ reportId, content });
        setComments((prev) => [created, ...prev]);
        return created;
      }

      const suspicious = /telegram|whatsapp|venmo|cashapp|http|pay\s+fee/i.test(content);
      const newComment = {
        id: `cmt-${Date.now().toString().slice(-4)}`,
        reportId,
        itemName,
        authorId: currentUser?.id || 'usr-101',
        authorName: currentUser?.name || 'Student',
        content: content.trim(),
        createdAt: new Date().toISOString(),
        flagged: suspicious,
        flagReason: suspicious ? 'Flagged by keyword safety filter' : undefined,
        status: suspicious ? 'Flagged' : 'Approved',
      };
      await reportsService.postComment(newComment);
      setComments((prev) => [newComment, ...prev]);
      appendLog(
        newComment.authorName,
        currentUser?.role === 'admin' ? 'Admin' : 'Student',
        suspicious ? 'Posted comment (auto-flagged)' : 'Posted comment',
        reportId,
        suspicious ? 'Warning' : 'Info'
      );
      return newComment;
    },
    [appendLog]
  );

  const deleteComment = useCallback(async (commentId) => {
    await reportsService.deleteComment(commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  }, []);

  const reportComment = useCallback(async (commentId, reason) => {
    const res = await reportsService.reportComment(commentId, reason);
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? { ...c, flagged: true, status: 'Flagged', flagReason: reason }
          : c
      )
    );
    return res;
  }, []);

  const moderateComment = useCallback(
    async (commentId, action, actorName = 'Admin') => {
      await reportsService.moderateComment(commentId, action);
      if (action === 'delete') {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
        if (USE_MOCK_DATA) {
          appendLog(actorName, 'Admin', 'Removed flagged comment', commentId, 'Critical');
        }
      } else if (action === 'approve') {
        setComments((prev) =>
          prev.map((c) =>
            c.id === commentId
              ? { ...c, flagged: false, status: 'Approved', flagReason: undefined }
              : c
          )
        );
      } else if (action === 'flag') {
        setComments((prev) =>
          prev.map((c) =>
            c.id === commentId
              ? {
                  ...c,
                  flagged: true,
                  status: 'Flagged',
                  flagReason: 'Manually flagged by moderator',
                }
              : c
          )
        );
      }
    },
    [appendLog]
  );

  const markNotificationRead = useCallback(async (id) => {
    await reportsService.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await reportsService.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const updateUserStatus = useCallback(async (userId, status) => {
    await reportsService.updateUserAccount(userId, { status });
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status } : u)));
  }, []);

  const updateUserRole = useCallback(async (userId, role) => {
    await reportsService.updateUserAccount(userId, { role });
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
  }, []);

  const updateSettings = useCallback(
    (nextSettings, actorName = 'Admin') => {
      setSettings((prev) => ({ ...prev, ...nextSettings }));
      appendLog(actorName, 'Admin', 'Updated platform configuration', 'System Settings', 'Info');
    },
    [appendLog]
  );

  return (
    <AppDataContext.Provider
      value={{
        reports,
        myReports,
        dashboardStats,
        adminDashboard,
        matches,
        claims,
        notifications,
        comments,
        users,
        logs,
        settings,
        monthlyChart,
        userActivityChart,
        loading,
        error,
        reload: loadData,
        createReport,
        updateReport,
        updateReportStatus,
        deleteReport,
        flagReport,
        submitClaim,
        updateClaimStatus,
        updateMatchStatus,
        runAiScan,
        addComment,
        deleteComment,
        reportComment,
        moderateComment,
        markNotificationRead,
        markAllNotificationsRead,
        updateUserStatus,
        updateUserRole,
        updateSettings,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}
