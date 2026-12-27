
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

import {
  ShieldCheck,
  Clock3,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  LogOut,
  Building2,
  FileCheck,
  LoaderCircle,
  Pencil,
  ArrowRight
} from 'lucide-react';

import './ProviderVerificationPending.css';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const translations = {
  en: {
    title: 'Verification Status',
    subtitle: 'Track the verification progress of your garage.',
    loading: 'Checking your verification status...',
    refresh: 'Refresh Status',
    refreshing: 'Refreshing...',
    pendingTitle: 'Application Under Review',
    pendingText: 'Your business details have been submitted successfully. Our admin team is reviewing your application. Please wait for approval.',
    approvedTitle: 'Verification Approved!',
    approvedText: 'Your business has been approved. You can now proceed to your provider dashboard.',
    rejectedTitle: 'Application Rejected',
    rejectedText: 'Your application was rejected. Review the administrator feedback below, update your business details and submit your application again.',
    blockedTitle: 'Account Blocked',
    blockedText: 'Your account has been blocked by the administrator. Please contact support.',
    suspendedTitle: 'Account Suspended',
    suspendedText: 'Your account has been temporarily suspended by the administrator. Dashboard access is currently unavailable.',
    incompleteTitle: 'Business Details Required',
    incompleteText: 'You have not completed your business profile yet.',
    business: 'Business',
    businessStatus: 'Business Details',
    documentStatus: 'Documents',
    verificationStatus: 'Verification',
    activeStatus: 'Account Availability',
    submitted: 'Submitted',
    incomplete: 'Incomplete',
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    notSubmitted: 'Not Submitted',
    active: 'Active',
    inactive: 'Inactive',
    rejectionReason: 'Administrator Feedback',
    suspensionReason: 'Suspension Reason',
    logout: 'Logout',
    completeDetails: 'Complete Business Details',
    resubmit: 'Update Details & Resubmit',
    dashboard: 'Go to Dashboard',
    error: 'Unable to load verification status. Please try again.',
    unauthorized: 'Your session has expired. Please login again.',
    backLogin: 'Back to Login',
    blockedNotice: 'Please contact the administrator for assistance.',
    pendingNotice: 'Your application is being reviewed. You can refresh this page to check for updates.',
    approvedNotice: 'Your provider account is approved and ready to use.'
  },

  si: {
    title: 'තහවුරු කිරීමේ තත්ත්වය',
    subtitle: 'ඔබගේ ගරාජයේ ලියාපදිංචි කිරීමේ තත්ත්වය මෙතැනින් බලන්න.',
    loading: 'තත්ත්වය පරීක්ෂා කරමින්...',
    refresh: 'තත්ත්වය නැවත පරීක්ෂා කරන්න',
    refreshing: 'නැවත පරීක්ෂා කරමින්...',
    pendingTitle: 'අයදුම්පත පරීක්ෂා කරමින් පවතී',
    pendingText: 'ඔබගේ ව්‍යාපාරික තොරතුරු සාර්ථකව යොමු කර ඇත. Admin කණ්ඩායම විසින් ඒවා පරීක්ෂා කරමින් පවතී. කරුණාකර අනුමැතිය ලැබෙන තෙක් රැඳී සිටින්න.',
    approvedTitle: 'තහවුරු කිරීම සාර්ථකයි!',
    approvedText: 'ඔබගේ ව්‍යාපාරය අනුමත කර ඇත. දැන් Provider Dashboard වෙත යා හැක.',
    rejectedTitle: 'අයදුම්පත ප්‍රතික්ෂේප කර ඇත',
    rejectedText: 'ඔබගේ අයදුම්පත ප්‍රතික්ෂේප කර ඇත. පහත Admin ප්‍රතිචාරය පරීක්ෂා කර ව්‍යාපාරික තොරතුරු යාවත්කාලීන කර නැවත ඉදිරිපත් කරන්න.',
    blockedTitle: 'ගිණුම අවහිර කර ඇත',
    blockedText: 'Admin විසින් ඔබගේ ගිණුම අවහිර කර ඇත. සහාය සඳහා Admin අමතන්න.',
    suspendedTitle: 'ගිණුම තාවකාලිකව අත්හිටුවා ඇත',
    suspendedText: 'Admin විසින් ඔබගේ ගිණුම තාවකාලිකව අත්හිටුවා ඇත. දැනට Dashboard වෙත පිවිසිය නොහැක.',
    incompleteTitle: 'ව්‍යාපාරික තොරතුරු අවශ්‍යයි',
    incompleteText: 'ඔබ තවමත් ව්‍යාපාරික තොරතුරු සම්පූර්ණ කර නැත.',
    business: 'ව්‍යාපාරය',
    businessStatus: 'ව්‍යාපාරික තොරතුරු',
    documentStatus: 'ලේඛන',
    verificationStatus: 'තහවුරු කිරීම',
    activeStatus: 'ගිණුමේ තත්ත්වය',
    submitted: 'යොමු කර ඇත',
    incomplete: 'සම්පූර්ණ කර නැත',
    pending: 'පරීක්ෂා කරමින්',
    approved: 'අනුමතයි',
    rejected: 'ප්‍රතික්ෂේපයි',
    notSubmitted: 'යොමු කර නැත',
    active: 'සක්‍රීයයි',
    inactive: 'අක්‍රීයයි',
    rejectionReason: 'Admin ප්‍රතිචාරය',
    suspensionReason: 'අත්හිටුවීමට හේතුව',
    logout: 'Logout',
    completeDetails: 'ව්‍යාපාරික තොරතුරු සම්පූර්ණ කරන්න',
    resubmit: 'තොරතුරු යාවත්කාලීන කර නැවත යොමු කරන්න',
    dashboard: 'Dashboard වෙත යන්න',
    error: 'තොරතුරු ලබාගත නොහැකියි. නැවත උත්සාහ කරන්න.',
    unauthorized: 'ඔබගේ Login session එක කල් ඉකුත් වී ඇත.',
    backLogin: 'Login වෙත යන්න',
    blockedNotice: 'සහාය සඳහා කරුණාකර Admin අමතන්න.',
    pendingNotice: 'ඔබගේ අයදුම්පත පරීක්ෂා කරමින් පවතී. නව තොරතුරු පරීක්ෂා කිරීමට නැවත පරීක්ෂා කරන්න.',
    approvedNotice: 'ඔබගේ සේවා සපයන්නාගේ ගිණුම අනුමත කර ඇත.'
  }
};

function getAuthData() {
  return {
    token:
      localStorage.getItem('nextgarage_token') ||
      sessionStorage.getItem('nextgarage_token'),

    role:
      localStorage.getItem('nextgarage_role') ||
      sessionStorage.getItem('nextgarage_role')
  };
}

function ProviderVerificationPending() {
  const navigate = useNavigate();

  const language =
    localStorage.getItem('nextgarage_language') || 'en';

  const t = translations[language] || translations.en;

  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchStatus = useCallback(async (manual = false) => {
    const { token, role } = getAuthData();

    if (!token || role !== 'provider') {
      navigate('/login?role=provider', { replace: true });
      return;
    }

    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const response = await axios.get(
        `${API_URL}/provider/status`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (response.data?.success && response.data?.provider) {
        setProvider(response.data.provider);
      } else {
        setError(t.error);
      }
    } catch (err) {
      if (
        err.response?.status === 401 ||
        err.response?.status === 403
      ) {
        setError(t.unauthorized);
      } else {
        setError(err.response?.data?.message || t.error);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate, t.error, t.unauthorized]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const logout = () => {
    [
      'nextgarage_token',
      'nextgarage_role',
      'nextgarage_account'
    ].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });

    navigate('/login?role=provider', { replace: true });
  };

  const getStatusText = (status) => {
    const values = {
      submitted: t.submitted,
      incomplete: t.incomplete,
      pending: t.pending,
      approved: t.approved,
      rejected: t.rejected,
      not_submitted: t.notSubmitted
    };

    return values[status] || status || '-';
  };

  const isBlocked = provider?.isBlocked === true;

  const isSuspended =
    provider?.adminAccessStatus === 'suspended';

  const isRejected =
    provider?.verificationStatus === 'rejected' ||
    provider?.documentStatus === 'rejected';

  const isApproved =
    provider?.verificationStatus === 'approved' &&
    provider?.documentStatus === 'approved' &&
    provider?.isVerified === true;

  const isIncomplete =
    provider?.businessDetailsStatus !== 'submitted';

  let statusType = 'pending';
  let statusTitle = t.pendingTitle;
  let statusDescription = t.pendingText;

  if (isBlocked) {
    statusType = 'blocked';
    statusTitle = t.blockedTitle;
    statusDescription = t.blockedText;
  } else if (isSuspended) {
    statusType = 'suspended';
    statusTitle = t.suspendedTitle;
    statusDescription = t.suspendedText;
  } else if (isRejected) {
    statusType = 'rejected';
    statusTitle = t.rejectedTitle;
    statusDescription = t.rejectedText;
  } else if (isApproved) {
    statusType = 'approved';
    statusTitle = t.approvedTitle;
    statusDescription = t.approvedText;
  } else if (isIncomplete) {
    statusType = 'incomplete';
    statusTitle = t.incompleteTitle;
    statusDescription = t.incompleteText;
  }

  const StatusIcon = {
    pending: Clock3,
    approved: CheckCircle2,
    rejected: XCircle,
    blocked: AlertTriangle,
    suspended: AlertTriangle,
    incomplete: FileCheck
  }[statusType];

  if (loading) {
    return (
      <main className="provider-status-page">
        <div className="provider-status-loading">
          <LoaderCircle
            className="provider-status-spinner"
            size={42}
          />
          <p>{t.loading}</p>
        </div>
      </main>
    );
  }

  if (error && !provider) {
    return (
      <main className="provider-status-page">
        <div className="provider-status-card">
          <AlertTriangle size={42} />
          <h2>{t.error}</h2>
          <p>{error}</p>

          <button
            type="button"
            onClick={() => fetchStatus(true)}
            disabled={refreshing}
          >
            <RefreshCw size={17} />
            {refreshing ? t.refreshing : t.refresh}
          </button>

          <button
            type="button"
            className="provider-status-secondary"
            onClick={logout}
          >
            {t.backLogin}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="provider-status-page">
      <div className="provider-status-container">

        <header className="provider-status-header">
          <div className="provider-status-logo">
            <ShieldCheck size={28} />
          </div>

          <div>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>

          <button
            type="button"
            className="provider-status-logout"
            onClick={logout}
          >
            <LogOut size={17} />
            {t.logout}
          </button>
        </header>

        <section className={`provider-status-hero ${statusType}`}>
          <div className="provider-status-hero-icon">
            <StatusIcon size={42} />
          </div>

          <h2>{statusTitle}</h2>
          <p>{statusDescription}</p>

          {provider?.businessName && (
            <div className="provider-status-business-name">
              <Building2 size={18} />
              {provider.businessName}
            </div>
          )}
        </section>

        <section className="provider-status-details">
          <h2>{t.business}</h2>

          <div className="provider-status-row">
            <span>{t.businessStatus}</span>
            <strong>
              {getStatusText(provider?.businessDetailsStatus)}
            </strong>
          </div>

          <div className="provider-status-row">
            <span>{t.documentStatus}</span>
            <strong>
              {getStatusText(provider?.documentStatus)}
            </strong>
          </div>

          <div className="provider-status-row">
            <span>{t.verificationStatus}</span>
            <strong>
              {getStatusText(provider?.verificationStatus)}
            </strong>
          </div>

          <div className="provider-status-row">
            <span>{t.activeStatus}</span>
            <strong>
              {provider?.isActive ? t.active : t.inactive}
            </strong>
          </div>

          {isRejected && provider?.rejectionReason && (
            <div className="provider-status-feedback">
              <strong>{t.rejectionReason}</strong>
              <p>{provider.rejectionReason}</p>
            </div>
          )}

          {isSuspended && provider?.suspensionReason && (
            <div className="provider-status-feedback">
              <strong>{t.suspensionReason}</strong>
              <p>{provider.suspensionReason}</p>
            </div>
          )}
        </section>

        {error && (
          <div className="provider-status-inline-error">
            {error}
          </div>
        )}

        <div className="provider-status-actions">

          {isApproved && !isBlocked && !isSuspended ? (
            <button
              type="button"
              className="provider-status-primary"
              onClick={() => navigate('/provider-dashboard')}
            >
              <ArrowRight size={18} />
              {t.dashboard}
            </button>

          ) : isRejected && !isBlocked && !isSuspended ? (
            <button
              type="button"
              className="provider-status-primary"
              onClick={() => navigate('/provider-business-details')}
            >
              <Pencil size={18} />
              {t.resubmit}
            </button>

          ) : isIncomplete && !isBlocked && !isSuspended ? (
            <button
              type="button"
              className="provider-status-primary"
              onClick={() => navigate('/provider-business-details')}
            >
              <FileCheck size={18} />
              {t.completeDetails}
            </button>

          ) : !isBlocked && !isSuspended ? (
            <button
              type="button"
              className="provider-status-primary"
              onClick={() => fetchStatus(true)}
              disabled={refreshing}
            >
              <RefreshCw
                size={18}
                className={refreshing ? 'provider-status-spinning' : ''}
              />
              {refreshing ? t.refreshing : t.refresh}
            </button>
          ) : (
            <p className="provider-status-restricted-notice">
              {t.blockedNotice}
            </p>
          )}

        </div>
      </div>
    </main>
  );
}

export default ProviderVerificationPending;
