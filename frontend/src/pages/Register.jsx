
import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';

import {
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  Phone,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Building2,
  LoaderCircle
} from 'lucide-react';

import logo from '../assets/logo3.webp';
import './Register.css';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const translations = {
  en: {
    back: 'Back to Account Selection',
    welcome: 'JOIN OUR COMMUNITY',
    heading: 'Grow Your Service Business',
    description: 'Join our service provider network and connect with customers who need your expertise.',
    benefits: [
      'Connect with new customers',
      'Manage your service bookings',
      'Grow your business'
    ],
    footer: 'Secure registration · NextGarageLK',

    providerTag: 'SERVICE PROVIDER ACCOUNT',
    customerTag: 'CUSTOMER ACCOUNT',

    providerTitle: 'Create Your Account',
    providerDescription: 'Enter your personal details to get started.',
    customerTitle: 'Create Your Customer Account',
    customerDescription: 'Register to find service providers and manage your vehicle service bookings.',

    contactName: 'Full Name',
    contactPlaceholder: 'Enter your full name',

    email: 'Email Address',
    emailPlaceholder: 'example@email.com',

    phone: 'Phone Number',
    phonePlaceholder: '+94 7X XXX XXXX',

    password: 'Password',
    passwordPlaceholder: 'Minimum 8 characters',

    confirmPassword: 'Confirm Password',
    confirmPlaceholder: 'Re-enter your password',

    providerSubmit: 'Create Provider Account',
    customerSubmit: 'Create Customer Account',
    submitting: 'Creating account...',

    loginText: 'Already have an account?',
    login: 'Sign In',

    security: 'Your information is protected and secure.',

    required: 'Please fill in all required fields.',
    invalidName: 'Please enter a valid name.',
    invalidPhone: 'Please enter a valid phone number.',
    invalidEmail: 'Please enter a valid email address.',
    passwordLength: 'Password must contain at least 8 characters.',
    passwordTooLong: 'Password must not exceed 72 UTF-8 bytes.',
    passwordMismatch: 'Passwords do not match.',

    registrationFailed: 'Registration failed. Please try again.',
    serverError: 'Unable to connect to the server. Please try again.',

    customerSuccess: 'Customer registration successful. Please sign in.',
    providerSuccess: 'Provider registration successful. Please sign in.',

    customerWelcome: 'Welcome to NextGarageLK',
    customerInfo: 'Create your customer account and easily connect with vehicle service providers.',

    customerBenefits: [
      'Find nearby service providers',
      'Book vehicle repair services',
      'Track your service bookings'
    ],

    providerLogin: 'Provider Login',
    customerLogin: 'Customer Login',

    showPassword: 'Show password',
    hidePassword: 'Hide password',
    showConfirmPassword: 'Show confirm password',
    hideConfirmPassword: 'Hide confirm password',

    duplicateAccount: 'Phone number or email already registered.'
  },

  si: {
    back: 'ගිණුම් තේරීමට ආපසු',

    welcome: 'අපගේ සේවා ජාලයට එක්වන්න',
    heading: 'ඔබේ සේවා ව්‍යාපාරය දියුණු කරගන්න',
    description: 'අපගේ සේවා සපයන්නන්ගේ ජාලයට එක්වී ඔබේ සේවාවන් අවශ්‍ය පාරිභෝගිකයන් සමඟ සම්බන්ධ වන්න.',

    benefits: [
      'නව පාරිභෝගිකයන් සමඟ සම්බන්ධ වන්න',
      'ඔබේ සේවා වෙන්කිරීම් කළමනාකරණය කරන්න',
      'ඔබේ ව්‍යාපාරය දියුණු කරගන්න'
    ],

    footer: 'ආරක්ෂිත ලියාපදිංචිය · NextGarageLK',

    providerTag: 'සේවා සපයන්නාගේ ගිණුම',
    customerTag: 'පාරිභෝගික ගිණුම',

    providerTitle: 'ඔබගේ ගිණුම සාදන්න',
    providerDescription: 'ආරම්භ කිරීමට ඔබගේ පුද්ගලික තොරතුරු ඇතුළත් කරන්න.',
    customerTitle: 'පාරිභෝගික ගිණුමක් සාදන්න',
    customerDescription: 'සේවා සපයන්නන් සොයා ගැනීමට සහ ඔබගේ වාහන සේවා වෙන්කිරීම් කළමනාකරණය කිරීමට ලියාපදිංචි වන්න.',

    contactName: 'සම්පූර්ණ නම',
    contactPlaceholder: 'ඔබගේ සම්පූර්ණ නම ඇතුළත් කරන්න',

    email: 'විද්‍යුත් තැපැල් ලිපිනය',
    emailPlaceholder: 'example@email.com',

    phone: 'දුරකථන අංකය',
    phonePlaceholder: '+94 7X XXX XXXX',

    password: 'මුරපදය',
    passwordPlaceholder: 'අවම වශයෙන් අක්ෂර 8ක්',

    confirmPassword: 'මුරපදය නැවත ඇතුළත් කරන්න',
    confirmPlaceholder: 'මුරපදය නැවත ඇතුළත් කරන්න',

    providerSubmit: 'සේවා සපයන්නාගේ ගිණුම සාදන්න',
    customerSubmit: 'පාරිභෝගික ගිණුම සාදන්න',
    submitting: 'ගිණුම සාදමින්...',

    loginText: 'දැනටමත් ගිණුමක් තිබේද?',
    login: 'පිවිසෙන්න',

    security: 'ඔබගේ තොරතුරු ආරක්ෂිතව සුරක්ෂිත කර ඇත.',

    required: 'කරුණාකර අත්‍යවශ්‍ය සියලුම තොරතුරු ඇතුළත් කරන්න.',
    invalidName: 'කරුණාකර වලංගු නමක් ඇතුළත් කරන්න.',
    invalidPhone: 'කරුණාකර වලංගු දුරකථන අංකයක් ඇතුළත් කරන්න.',
    invalidEmail: 'කරුණාකර වලංගු විද්‍යුත් තැපැල් ලිපිනයක් ඇතුළත් කරන්න.',

    passwordLength: 'මුරපදය අවම වශයෙන් අක්ෂර 8කින් සමන්විත විය යුතුයි.',
    passwordTooLong: 'මුරපදය UTF-8 bytes 72 ඉක්මවිය නොහැක.',
    passwordMismatch: 'මුරපද දෙක එකිනෙකට ගැළපෙන්නේ නැත.',

    registrationFailed: 'ලියාපදිංචිය අසාර්ථකයි. නැවත උත්සාහ කරන්න.',
    serverError: 'සේවාදායකයට සම්බන්ධ වීමට නොහැකියි. නැවත උත්සාහ කරන්න.',

    customerSuccess: 'පාරිභෝගික ලියාපදිංචිය සාර්ථකයි. දැන් පිවිසෙන්න.',
    providerSuccess: 'සේවා සපයන්නාගේ ලියාපදිංචිය සාර්ථකයි. දැන් පිවිසෙන්න.',

    customerWelcome: 'NextGarageLK වෙත සාදරයෙන් පිළිගනිමු',
    customerInfo: 'ඔබගේ පාරිභෝගික ගිණුම සාදා වාහන සේවා සපයන්නන් සමඟ පහසුවෙන් සම්බන්ධ වන්න.',

    customerBenefits: [
      'ළඟම ඇති සේවා සපයන්නන් සොයාගන්න',
      'වාහන අලුත්වැඩියා සේවා වෙන්කරවා ගන්න',
      'ඔබගේ සේවා වෙන්කිරීම් පරීක්ෂා කරන්න'
    ],

    providerLogin: 'සේවා සපයන්නාගේ පිවිසුම',
    customerLogin: 'පාරිභෝගික පිවිසුම',

    showPassword: 'මුරපදය පෙන්වන්න',
    hidePassword: 'මුරපදය සඟවන්න',
    showConfirmPassword: 'මුරපදය පෙන්වන්න',
    hideConfirmPassword: 'මුරපදය සඟවන්න',

    duplicateAccount: 'මෙම දුරකථන අංකය හෝ විද්‍යුත් තැපැල් ලිපිනය දැනටමත් ලියාපදිංචි කර ඇත.'
  }
};

function Register() {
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

  const isProvider = role === 'provider';
  const isCustomer = role === 'customer';

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));

    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!isCustomer && !isProvider) {
      setError(t.registrationFailed);
      return;
    }

    // Required field validation
    if (
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.phone.trim() ||
      !formData.password ||
      !formData.confirmPassword
    ) {
      setError(t.required);
      return;
    }

    // Name validation
    if (
      formData.name.trim().length > 100 ||
      formData.name.trim().length < 2
    ) {
      setError(t.invalidName);
      return;
    }

    // Phone validation
    if (!/^[0-9+\-\s()]{7,20}$/.test(formData.phone.trim())) {
      setError(t.invalidPhone);
      return;
    }

    // Email validation
    if (
      formData.email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
    ) {
      setError(t.invalidEmail);
      return;
    }

    // Password validation
    if (formData.password.length < 8) {
      setError(t.passwordLength);
      return;
    }

    if (new TextEncoder().encode(formData.password).length > 72) {
      setError(t.passwordTooLong);
      return;
    }

    // Confirm password validation
    if (formData.password !== formData.confirmPassword) {
      setError(t.passwordMismatch);
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccess('');

      const endpoint = isProvider
        ? `${API_URL}/auth/register`
        : `${API_URL}/auth/customer/register`;

      const requestData = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password
      };

      const response = await axios.post(endpoint, requestData);

      if (!response.data?.success) {
        setError(response.data?.message || t.registrationFailed);
        return;
      }

      setSuccess(
        response.data.message ||
        (isProvider ? t.providerSuccess : t.customerSuccess)
      );

      const selectedRole = isProvider ? 'provider' : 'customer';

      localStorage.setItem('nextgarage_role', selectedRole);

      // Redirect to the relevant login page
      window.setTimeout(() => {
        navigate(`/login?role=${selectedRole}`, {
          replace: true
        });
      }, 1500);

    } catch (err) {
      const status = err.response?.status;
      const serverMessage = err.response?.data?.message;

      if (status === 409) {
        setError(t.duplicateAccount);
      } else if (status === 400 && serverMessage) {
        setError(serverMessage);
      } else {
        setError(serverMessage || t.serverError);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="register-page">
      <div className="register-decoration register-decoration-one" />
      <div className="register-decoration register-decoration-two" />

      <div className="register-main-container">

        <button
          className="register-back-button"
          type="button"
          onClick={() => navigate('/home#roles')}
        >
          <ArrowLeft size={17} />
          <span>{t.back}</span>
        </button>

        <div className="register-container">

          {/* LEFT INFORMATION PANEL */}
          <section className="register-info-panel">

            <div className="register-logo">
              <img src={logo} alt="NextGarage logo" />
            </div>

            <div className="register-info-content">

              <span className="register-welcome-tag">
                <ShieldCheck size={15} />
                {isProvider ? t.welcome : t.customerWelcome}
              </span>

              <div className="register-role-icon">
                {isProvider ? (
                  <Building2 size={32} />
                ) : (
                  <UserRound size={34} />
                )}
              </div>

              <h1>
                {isProvider ? t.heading : t.customerTitle}
              </h1>

              <p>
                {isProvider ? t.description : t.customerInfo}
              </p>

              <div className="register-benefits">
                {(isProvider ? t.benefits : t.customerBenefits).map(
                  (item) => (
                    <div className="register-benefit" key={item}>
                      <CheckCircle2 size={18} />
                      <span>{item}</span>
                    </div>
                  )
                )}
              </div>

            </div>

            <div className="register-info-footer">
              {t.footer}
            </div>

          </section>

          {/* RIGHT REGISTRATION FORM */}
          <section className="register-form-panel">

            <div className="register-form-heading">

              <span className="register-form-tag">
                {isProvider ? t.providerTag : t.customerTag}
              </span>

              <h2>
                {isProvider ? t.providerTitle : t.customerTitle}
              </h2>

              <p>
                {isProvider
                  ? t.providerDescription
                  : t.customerDescription}
              </p>

            </div>

            <form
              onSubmit={handleSubmit}
              className="register-form"
              noValidate
            >

              {/* FULL NAME */}
              <div className="register-input-group">
                <label htmlFor="name">
                  {t.contactName}
                </label>

                <div className="register-input-wrapper">
                  <UserRound size={18} />

                  <input
                    id="name"
                    type="text"
                    name="name"
                    placeholder={t.contactPlaceholder}
                    value={formData.name}
                    onChange={handleChange}
                    autoComplete="name"
                    maxLength={100}
                    required
                  />
                </div>
              </div>

              {/* EMAIL */}
              <div className="register-input-group">
                <label htmlFor="email">
                  {t.email}
                </label>

                <div className="register-input-wrapper">
                  <Mail size={18} />

                  <input
                    id="email"
                    type="email"
                    name="email"
                    placeholder={t.emailPlaceholder}
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    maxLength={254}
                    required
                  />
                </div>
              </div>

              {/* PHONE */}
              <div className="register-input-group">
                <label htmlFor="phone">
                  {t.phone}
                </label>

                <div className="register-input-wrapper">
                  <Phone size={18} />

                  <input
                    id="phone"
                    type="tel"
                    name="phone"
                    placeholder={t.phonePlaceholder}
                    value={formData.phone}
                    onChange={handleChange}
                    autoComplete="tel"
                    maxLength={20}
                    required
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div className="register-input-group">
                <label htmlFor="password">
                  {t.password}
                </label>

                <div className="register-input-wrapper">
                  <LockKeyhole size={18} />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder={t.passwordPlaceholder}
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="new-password"
                    required
                  />

                  <button
                    type="button"
                    className="register-password-toggle"
                    onClick={() =>
                      setShowPassword((previous) => !previous)
                    }
                    aria-label={
                      showPassword ? t.hidePassword : t.showPassword
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* CONFIRM PASSWORD */}
              <div className="register-input-group">
                <label htmlFor="confirmPassword">
                  {t.confirmPassword}
                </label>

                <div className="register-input-wrapper">
                  <LockKeyhole size={18} />

                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder={t.confirmPlaceholder}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    autoComplete="new-password"
                    required
                  />

                  <button
                    type="button"
                    className="register-password-toggle"
                    onClick={() =>
                      setShowConfirmPassword((previous) => !previous)
                    }
                    aria-label={
                      showConfirmPassword
                        ? t.hideConfirmPassword
                        : t.showConfirmPassword
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* ERROR */}
              {error && (
                <div className="register-error" role="alert">
                  {error}
                </div>
              )}

              {/* SUCCESS */}
              {success && (
                <div className="register-success" role="status">
                  {success}
                </div>
              )}

              {/* SUBMIT */}
              <button
                type="submit"
                className="register-submit-button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <LoaderCircle
                      className="register-spinner"
                      size={18}
                    />
                    <span>{t.submitting}</span>
                  </>
                ) : (
                  <>
                    <span>
                      {isProvider
                        ? t.providerSubmit
                        : t.customerSubmit}
                    </span>

                    <ArrowRight size={19} />
                  </>
                )}
              </button>

            </form>

            {/* LOGIN LINK */}
            <div className="register-login-link">
              <span>{t.loginText}</span>

              <Link
                to={`/login?role=${isProvider ? 'provider' : 'customer'}`}
                onClick={() => {
                  localStorage.setItem(
                    'nextgarage_role',
                    isProvider ? 'provider' : 'customer'
                  );
                }}
              >
                {t.login}
              </Link>
            </div>

            <div className="register-security-note">
              <ShieldCheck size={17} />
              <span>{t.security}</span>
            </div>

          </section>

        </div>
      </div>
    </main>
  );
}

export default Register;
