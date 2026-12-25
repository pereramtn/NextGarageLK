
import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';

import {
  Eye,
  EyeOff,
  Phone,
  LockKeyhole,
  ArrowLeft,
  ShieldCheck,
  CarFront,
  Wrench,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  UserRound,
  LoaderCircle
} from 'lucide-react';

import logo from '../assets/logo3.webp';
import './Login.css';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const translations = {
  en: {
    changeAccount: 'Change Account Type',
    welcome: 'YOUR JOURNEY STARTS HERE',

    customer: {
      title: 'Customer Login',
      heading: 'Your journey starts here.',
      description: 'Access vehicle assistance and manage your service bookings.',
      formDescription: 'Enter your registered phone number and password.',
      features: [
        'Find trusted vehicle service providers',
        'Manage your service requests',
        'Track your bookings'
      ]
    },

    provider: {
      title: 'Provider Login',
      heading: 'Your business, one step ahead.',
      description: 'Manage your services and stay connected with customers.',
      formDescription: 'Enter your registered phone number and password.',
      features: [
        'Manage service availability',
        'Receive and manage bookings',
        'Manage your provider account'
      ]
    },

    admin: {
      title: 'Administrator Login',
      heading: 'Manage with confidence.',
      description: 'Access the administration area of NextGarageLK.',
      formDescription: 'Enter your administrator username and password.',
      features: [
        'Manage platform activities',
        'Review provider accounts',
        'Monitor platform operations'
      ]
    },

    username: 'Admin Username',
    usernamePlaceholder: 'Enter your username',
    phone: 'Phone Number',
    phonePlaceholder: 'Enter your phone number',
    password: 'Password',
    passwordPlaceholder: 'Enter your password',

    remember: 'Remember me',
    signIn: 'Sign In',
    wait: 'Please wait...',

    security: 'Your account information is protected.',
    backHome: 'Back to Home',
    support: 'Need assistance? Contact our support team.',
    footer: 'Reliable assistance. Better connections.',

    credentialsRequired: 'Please enter your login credentials.',
    loginFailed: 'Login failed.',
    serverError: 'Unable to connect to the server. Please try again.',

    wrongRole: 'This account is registered as {role}. Please select the correct account type.',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    roleMismatch: 'Please select the correct account type.',
    unexpected: 'Something went wrong. Please try again.',

    suspended: 'Your provider account has been suspended by the administrator.',
    blocked: 'Your account has been blocked by the administrator.',
    pending: 'Your business details are being reviewed. Please wait for administrator approval.',
    completeBusiness: 'Please complete your business details before accessing the provider dashboard.'
  },

  si: {
    changeAccount: 'ගිණුම් වර්ගය වෙනස් කරන්න',
    welcome: 'ඔබේ ගමන මෙතැනින් ආරම්භ වේ',

    customer: {
      title: 'පාරිභෝගික පිවිසුම',
      heading: 'ඔබේ ගමන මෙතැනින් ආරම්භ වේ.',
      description: 'වාහන සහාය ලබාගන්න. ඔබේ සේවා වෙන්කිරීම් කළමනාකරණය කරන්න.',
      formDescription: 'ලියාපදිංචි දුරකථන අංකය සහ මුරපදය ඇතුළත් කරන්න.',
      features: [
        'විශ්වාසදායක සේවා සපයන්නන් සොයාගන්න',
        'ඔබේ සේවා ඉල්ලීම් කළමනාකරණය කරන්න',
        'ඔබේ වෙන්කිරීම් නිරීක්ෂණය කරන්න'
      ]
    },

    provider: {
      title: 'සේවා සපයන්නාගේ පිවිසුම',
      heading: 'ඔබේ ව්‍යාපාරය තවත් ඉදිරියට.',
      description: 'ඔබේ සේවාවන් කළමනාකරණය කර පාරිභෝගිකයන් සමඟ සම්බන්ධ වන්න.',
      formDescription: 'ලියාපදිංචි දුරකථන අංකය සහ මුරපදය ඇතුළත් කරන්න.',
      features: [
        'සේවා ලබාගත හැකි තත්ත්වය කළමනාකරණය කරන්න',
        'වෙන්කිරීම් ලබාගෙන කළමනාකරණය කරන්න',
        'ඔබේ සේවා සපයන්නාගේ ගිණුම කළමනාකරණය කරන්න'
      ]
    },

    admin: {
      title: 'පරිපාලක පිවිසුම',
      heading: 'විශ්වාසයෙන් කළමනාකරණය කරන්න.',
      description: 'NextGarageLK පද්ධතියේ පරිපාලන අංශයට පිවිසෙන්න.',
      formDescription: 'පරිපාලක පරිශීලක නාමය සහ මුරපදය ඇතුළත් කරන්න.',
      features: [
        'පද්ධතියේ ක්‍රියාකාරකම් කළමනාකරණය කරන්න',
        'සේවා සපයන්නන්ගේ ගිණුම් පරීක්ෂා කරන්න',
        'පද්ධතියේ මෙහෙයුම් නිරීක්ෂණය කරන්න'
      ]
    },

    username: 'පරිපාලක පරිශීලක නාමය',
    usernamePlaceholder: 'පරිශීලක නාමය ඇතුළත් කරන්න',
    phone: 'දුරකථන අංකය',
    phonePlaceholder: 'ඔබගේ දුරකථන අංකය ඇතුළත් කරන්න',
    password: 'මුරපදය',
    passwordPlaceholder: 'ඔබගේ මුරපදය ඇතුළත් කරන්න',

    remember: 'මාව මතක තබාගන්න',
    signIn: 'පිවිසෙන්න',
    wait: 'කරුණාකර රැඳී සිටින්න...',

    security: 'ඔබගේ ගිණුම් තොරතුරු ආරක්ෂිතයි.',
    backHome: 'මුල් පිටුවට',
    support: 'උදව් අවශ්‍යද? අපගේ සහාය කණ්ඩායම අමතන්න.',
    footer: 'විශ්වාසදායක සහාය. වඩා හොඳ සම්බන්ධතා.',

    credentialsRequired: 'කරුණාකර පිවිසුම් තොරතුරු ඇතුළත් කරන්න.',
    loginFailed: 'පිවිසීම අසාර්ථකයි.',
    serverError: 'සේවාදායකයට සම්බන්ධ වීමට නොහැකියි. නැවත උත්සාහ කරන්න.',

    wrongRole: 'මෙම ගිණුම {role} ලෙස ලියාපදිංචි කර ඇත. නිවැරදි ගිණුම් වර්ගය තෝරන්න.',
    showPassword: 'මුරපදය පෙන්වන්න',
    hidePassword: 'මුරපදය සඟවන්න',
    roleMismatch: 'කරුණාකර නිවැරදි ගිණුම් වර්ගය තෝරන්න.',
    unexpected: 'දෝෂයක් සිදුවිය. නැවත උත්සාහ කරන්න.',

    suspended: 'පරිපාලක විසින් ඔබගේ සේවා සපයන්නාගේ ගිණුම තාවකාලිකව අත්හිටුවා ඇත.',
    blocked: 'පරිපාලක විසින් ඔබගේ ගිණුම අවහිර කර ඇත.',
    pending: 'ඔබගේ ව්‍යාපාරික තොරතුරු පරීක්ෂා කරමින් පවතී. පරිපාලක අනුමැතිය ලැබෙන තෙක් රැඳී සිටින්න.',
    completeBusiness: 'Dashboard එකට පිවිසීමට පෙර ඔබගේ ව්‍යාපාරික තොරතුරු සම්පූර්ණ කරන්න.'
  }
};

function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const role = (
    searchParams.get('role') ||
    localStorage.getItem('nextgarage_role') ||
    'customer'
  ).toLowerCase();

  const language =
    localStorage.getItem('nextgarage_language') || 'en';

  const t = translations[language] || translations.en;

  const currentRole = t[role] || t.customer;

  const RoleIcon =
    role === 'provider' ? Wrench :
    role === 'admin' ? ShieldCheck : CarFront;

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    phone: '',
    password: ''
  });

  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));

    setError('');
  };

  // SAVE AUTHENTICATION

  
const saveAuthentication = (token, account, authenticatedRole) => {

  // Validate provider status BEFORE saving authentication
  if (authenticatedRole === 'provider') {

    if (account.isBlocked) {
      setError(t.blocked);
      return;
    }

    if (account.adminAccessStatus === 'suspended') {
      setError(t.suspended);
      return;
    }
  }

  // Clear previous authentication
  localStorage.removeItem('nextgarage_token');
  sessionStorage.removeItem('nextgarage_token');

  localStorage.removeItem('nextgarage_account');
  sessionStorage.removeItem('nextgarage_account');

  localStorage.removeItem('nextgarage_role');
  sessionStorage.removeItem('nextgarage_role');

  // Save authentication
  const storage = rememberMe ? localStorage : sessionStorage;

  storage.setItem('nextgarage_token', token);
  storage.setItem('nextgarage_role', authenticatedRole);
  storage.setItem('nextgarage_account', JSON.stringify(account));

  localStorage.setItem('nextgarage_role', authenticatedRole);

  // CUSTOMER
  if (authenticatedRole === 'customer') {
    navigate('/customer-dashboard', { replace: true });
    return;
  }

  // ADMIN
  if (authenticatedRole === 'admin') {
    navigate('/admin-dashboard', { replace: true });
    return;
  }

  // PROVIDER
  if (authenticatedRole === 'provider') {

    const verificationRejected =
      account.verificationStatus === 'rejected' ||
      account.documentStatus === 'rejected';

    // Incomplete or rejected business details
    if (
      account.businessDetailsStatus === 'incomplete' ||
      !account.businessDetailsStatus ||
      verificationRejected
    ) {
      navigate('/provider-business-details', {
        replace: true
      });
      return;
    }

    // Fully approved provider
    const fullyApproved =
      account.verificationStatus === 'approved' &&
      account.documentStatus === 'approved' &&
      account.isVerified === true;

    if (fullyApproved) {
      navigate('/provider-dashboard', {
        replace: true
      });
      return;
    }

    // Waiting for administrator approval
    navigate('/provider-verification-pending', {
      replace: true
    });

    return;
  }

  setError(t.roleMismatch);
};


  // LOGIN

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      role === 'admin'
        ? !formData.username.trim() || !formData.password
        : !formData.phone.trim() || !formData.password
    ) {
      setError(t.credentialsRequired);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const loginPayload = role === 'admin'
        ? {
            username: formData.username.trim(),
            password: formData.password
          }
        : {
            phone: formData.phone.trim(),
            password: formData.password
          };

      const response = await axios.post(
        `${API_URL}/auth/login`,
        loginPayload
      );

      const data = response.data;

      if (!data.success || !data.token || !data.account) {
        setError(data.message || t.loginFailed);
        return;
      }

      if (data.account.role !== role) {
        const accountRole =
          data.account.role === 'admin'
            ? 'Administrator'
            : data.account.role === 'provider'
              ? 'Provider'
              : 'Customer';

        setError(
          t.wrongRole.replace('{role}', accountRole)
        );

        return;
      }

      saveAuthentication(
        data.token,
        data.account,
        data.account.role
      );

    } catch (err) {
      setError(
        err.response?.data?.message || t.serverError
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">

      <div className="login-decoration login-decoration-one"></div>
      <div className="login-decoration login-decoration-two"></div>

      <div className="login-main-container">

        <button
          type="button"
          className="login-back-button"
          onClick={() => navigate('/home#roles')}
        >
          <ArrowLeft size={18} />
          <span>{t.changeAccount}</span>
        </button>

        <section className="login-layout">

          {/* WELCOME PANEL */}

          <div className="login-welcome-panel">

            <div className="login-panel-top">

              <div className="login-panel-logo">
                <img src={logo} alt="NextGarage logo" />
              </div>

              <span className="login-panel-badge">
                <Sparkles size={14} />
                {t.welcome}
              </span>

            </div>

            <div className="login-panel-content">

              <div className="login-panel-role-icon">
                <RoleIcon size={32} />
              </div>

              <h1>{currentRole.heading}</h1>

              <p>{currentRole.description}</p>

              <div className="login-panel-features">

                {currentRole.features.map((feature) => (
                  <div className="login-panel-feature" key={feature}>
                    <CheckCircle2 size={18} />
                    <span>{feature}</span>
                  </div>
                ))}

              </div>

            </div>

            <div className="login-panel-bottom">
              <div className="login-panel-bottom-line"></div>
              <p>{t.footer}</p>
              <span>© {new Date().getFullYear()} NextGarageLK</span>
            </div>

            <div className="login-panel-decoration"></div>

          </div>

          {/* LOGIN FORM */}

          <div className="login-form-panel">

            <div className="login-mobile-logo">
              <img src={logo} alt="NextGarage logo" />
            </div>

            <div className="login-form-heading">

              <div className="login-form-role-icon">
                <RoleIcon size={25} />
              </div>

              <span className="login-form-label">
                {currentRole.title.toUpperCase()}
              </span>

              <h2>{currentRole.title}</h2>

              <p>{currentRole.formDescription}</p>

            </div>

            <form onSubmit={handleSubmit} noValidate>

              {/* ADMIN USERNAME */}

              {role === 'admin' ? (
                <div className="login-form-group">

                  <label htmlFor="username">
                    {t.username}
                  </label>

                  <div className="login-input-wrapper">

                    <UserRound size={19} />

                    <input
                      id="username"
                      type="text"
                      name="username"
                      placeholder={t.usernamePlaceholder}
                      value={formData.username}
                      onChange={handleChange}
                      autoComplete="username"
                      disabled={loading}
                      required
                    />

                  </div>

                </div>
              ) : (
                /* CUSTOMER / PROVIDER PHONE */

                <div className="login-form-group">

                  <label htmlFor="phone">
                    {t.phone}
                  </label>

                  <div className="login-input-wrapper">

                    <Phone size={19} />

                    <input
                      id="phone"
                      type="tel"
                      name="phone"
                      placeholder={t.phonePlaceholder}
                      value={formData.phone}
                      onChange={handleChange}
                      autoComplete="tel"
                      disabled={loading}
                      required
                    />

                  </div>

                </div>
              )}

              {/* PASSWORD */}

              <div className="login-form-group">

                <label htmlFor="password">
                  {t.password}
                </label>

                <div className="login-input-wrapper">

                  <LockKeyhole size={19} />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder={t.passwordPlaceholder}
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    disabled={loading}
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={
                      showPassword ? t.hidePassword : t.showPassword
                    }
                  >
                    {showPassword
                      ? <EyeOff size={19} />
                      : <Eye size={19} />}
                  </button>

                </div>

              </div>

              {/* REMEMBER ME */}

              <div className="login-options">

                <label className="remember-option">

                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />

                  <span>{t.remember}</span>

                </label>

              </div>

              {/* ERROR MESSAGE */}

              {error && (
                <div className="login-error-message" role="alert">
                  {error}
                </div>
              )}

              {/* SUBMIT */}

              <button
                type="submit"
                className="login-submit-button"
                disabled={loading}
              >

                {loading ? (
                  <>
                    <LoaderCircle className="login-spinner" size={19} />
                    <span>{t.wait}</span>
                  </>
                ) : (
                  <>
                    <span>{t.signIn}</span>
                    <ArrowRight size={19} />
                  </>
                )}

              </button>

            </form>

            {/* PROVIDER REGISTRATION */}

            {role === 'provider' && (
              <div className="login-register-link">

                <span>
                  {language === 'si'
                    ? 'ගිණුමක් නැද්ද?'
                    : "Don't have an account?"}
                </span>

                <Link to="/register?role=provider">
                  {language === 'si'
                    ? 'ගිණුමක් සාදන්න'
                    : 'Create Account'}
                </Link>

              </div>
            )}

            {/* CUSTOMER REGISTRATION */}

            {role === 'customer' && (
              <div className="login-register-link">

                <span>
                  {language === 'si'
                    ? 'ගිණුමක් නැද්ද?'
                    : "Don't have an account?"}
                </span>

                <Link to="/register?role=customer">
                  {language === 'si'
                    ? 'ගිණුමක් සාදන්න'
                    : 'Create Account'}
                </Link>

              </div>
            )}

            <div className="login-security-note">
              <ShieldCheck size={17} />
              <span>{t.security}</span>
            </div>

            <button
              type="button"
              className="login-back-home"
              onClick={() => navigate('/home')}
            >
              {t.backHome}
            </button>

          </div>

        </section>

        <p className="login-bottom-text">
          {t.support}
        </p>

      </div>

    </main>
  );
}

export default Login;
