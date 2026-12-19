
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  CarFront,
  Wrench,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  LogIn,
  UserPlus,
  UserRound,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

import logo from '../assets/logo.png';
import './RoleSelection.css';

function RoleSelection() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState('');

  // Get selected language
  const language =
    localStorage.getItem('nextgarage_language') || 'en';

  // Translations
  const translations = {
    en: {
      backHome: 'Back to Home',
      secureAccess: 'Secure Access',
      welcome: 'WELCOME TO NEXTGARAGELK',
      heading1: "Let's get you",
      heading2: ' on the right road.',
      description:
        'Choose how you want to use our platform. Select your role to continue your journey.',
      sectionNumber: '01',
      accountType: 'SELECT YOUR ACCOUNT TYPE',

      roles: {
        customer: {
          title: 'Customer',
          subtitle: 'Find the help you need',
          description:
            'Discover nearby vehicle services, explore trusted providers and get roadside assistance.',
          tag: 'GET ASSISTANCE',
          choose: 'CHOOSE THIS ROLE'
        },
        provider: {
          title: 'Service Provider',
          subtitle: 'Grow your service business',
          description:
            'Manage your garage services, receive bookings and connect with customers.',
          tag: 'PROVIDE SERVICES',
          choose: 'CHOOSE THIS ROLE'
        },
        admin: {
          title: 'Administrator',
          subtitle: 'Manage the platform',
          description:
            'Access administrative tools to manage users, service providers and activities.',
          tag: 'ADMIN ACCESS',
          choose: 'CHOOSE THIS ROLE'
        }
      },

      selected: 'SELECTED',
      continue: '02 / CONTINUE',
      continueAs: 'Continue as',
      chooseOption: 'Choose an option below to proceed.',

      guest: 'Continue as Guest',
      login: 'Login',
      createAccount: 'Create Account',
      providerLogin: 'Provider Login',
      providerRegister: 'Register as Provider',
      adminLogin: 'Administrator Login',

      guestNote:
        'You can explore services without creating an account.',

      footer:
        'Your journey to reliable vehicle assistance starts here.'
    },

    si: {
      backHome: 'මුල් පිටුවට යන්න',
      secureAccess: 'ආරක්ෂිත ප්‍රවේශය',
      welcome: 'NEXTGARAGELK වෙත සාදරයෙන් පිළිගනිමු',
      heading1: 'ඔබගේ ගමන',
      heading2: ' නිවැරදි මාර්ගයෙන් අරඹන්න.',
      description:
        'ඔබට අපගේ සේවාව භාවිතා කිරීමට අවශ්‍ය ආකාරය තෝරන්න. ඉදිරියට යාමට ඔබගේ භූමිකාව තෝරන්න.',
      sectionNumber: '01',
      accountType: 'ඔබගේ ගිණුම් වර්ගය තෝරන්න',

      roles: {
        customer: {
          title: 'පාරිභෝගික',
          subtitle: 'ඔබට අවශ්‍ය සහාය ලබාගන්න',
          description:
            'ඔබ අසල ඇති වාහන සේවා සොයාගන්න. විශ්වාසදායක සේවා සපයන්නන් තෝරාගෙන මාර්ග සහාය ලබාගන්න.',
          tag: 'සහාය ලබාගන්න',
          choose: 'මෙම භූමිකාව තෝරන්න'
        },
        provider: {
          title: 'සේවා සපයන්නා',
          subtitle: 'ඔබගේ සේවා ව්‍යාපාරය දියුණු කරගන්න',
          description:
            'ඔබගේ ගරාජ් සේවා කළමනාකරණය කරන්න. වෙන්කිරීම් ලබාගෙන පාරිභෝගිකයන් සමඟ සම්බන්ධ වන්න.',
          tag: 'සේවා සපයන්න',
          choose: 'මෙම භූමිකාව තෝරන්න'
        },
        admin: {
          title: 'පරිපාලක',
          subtitle: 'පද්ධතිය කළමනාකරණය කරන්න',
          description:
            'පරිශීලකයන්, සේවා සපයන්නන් සහ පද්ධතියේ ක්‍රියාකාරකම් කළමනාකරණය කරන්න.',
          tag: 'පරිපාලක ප්‍රවේශය',
          choose: 'මෙම භූමිකාව තෝරන්න'
        }
      },

      selected: 'තෝරාගෙන ඇත',
      continue: '02 / ඉදිරියට යන්න',
      continueAs: 'ලෙස ඉදිරියට යන්න',
      chooseOption: 'ඉදිරියට යාමට පහත විකල්පයක් තෝරන්න.',

      guest: 'අමුත්තෙකු ලෙස ඉදිරියට යන්න',
      login: 'පිවිසෙන්න',
      createAccount: 'ගිණුමක් සාදන්න',
      providerLogin: 'සේවා සපයන්නා ලෙස පිවිසෙන්න',
      providerRegister: 'සේවා සපයන්නෙකු ලෙස ලියාපදිංචි වන්න',
      adminLogin: 'පරිපාලක ලෙස පිවිසෙන්න',

      guestNote:
        'ගිණුමක් සාදා නොගෙන වුවද ඔබට සේවාවන් පරීක්ෂා කළ හැකිය.',

      footer:
        'විශ්වාසදායක වාහන සහායක් ලබාගැනීමේ ඔබගේ ගමන මෙතැනින් ආරම්භ වේ.'
    }
  };

  const t = translations[language] || translations.en;

  const roles = [
    {
      id: 'customer',
      icon: CarFront,
      number: '01',
      theme: 'customer'
    },
    {
      id: 'provider',
      icon: Wrench,
      number: '02',
      theme: 'provider'
    },
    {
      id: 'admin',
      icon: ShieldCheck,
      number: '03',
      theme: 'admin'
    }
  ];

  const handleNavigation = (page) => {
    if (!selectedRole) return;

    localStorage.setItem('nextgarage_role', selectedRole);

    if (page === 'guest') {
      navigate('/guest-home');
      return;
    }

    navigate(`/${page}?role=${selectedRole}`);
  };

  const selectedRoleData = roles.find(
    (role) => role.id === selectedRole
  );

  return (
    <main className="role-selection-page">

      <div className="role-decoration role-decoration-one"></div>
      <div className="role-decoration role-decoration-two"></div>
      <div className="role-decoration role-decoration-three"></div>

      <div className="role-selection-container">

        {/* TOP BAR */}
        <div className="role-topbar">

          <button
            type="button"
            className="role-back-button"
            onClick={() => navigate('/home')}
          >
            <ArrowLeft size={18} />
            <span>{t.backHome}</span>
          </button>

          <div className="role-secure-label">
            <ShieldCheck size={16} />
            {t.secureAccess}
          </div>

        </div>

        {/* HEADER */}
        <section className="role-header">

          <div className="role-logo-wrapper">
            <img src={logo} alt="NextGarage logo" />
          </div>

          <div className="role-welcome-badge">
            <Sparkles size={15} />
            {t.welcome}
          </div>

          <h1>
            {t.heading1}
            <span>{t.heading2}</span>
          </h1>

          <p>{t.description}</p>

        </section>

        {/* ROLE CARDS */}
        <section className="role-selection-content">

          <div className="role-section-label">
            <span>{t.sectionNumber}</span>
            <p>{t.accountType}</p>
            <div></div>
          </div>

          <div className="role-cards">

            {roles.map((role) => {
              const Icon = role.icon;
              const isSelected = selectedRole === role.id;
              const roleText = t.roles[role.id];

              return (
                <button
                  key={role.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`role-card role-card-${role.theme} ${
                    isSelected ? 'selected' : ''
                  }`}
                  onClick={() => setSelectedRole(role.id)}
                >

                  <div className="role-card-top">

                    <span className="role-card-number">
                      {role.number}
                    </span>

                    {isSelected ? (
                      <span className="role-selected-check">
                        <CheckCircle2 size={20} />
                      </span>
                    ) : (
                      <span className="role-card-arrow">
                        <ArrowRight size={19} />
                      </span>
                    )}

                  </div>

                  <div className="role-icon-wrapper">
                    <Icon size={32} strokeWidth={1.8} />
                  </div>

                  <span className="role-card-tag">
                    {roleText.tag}
                  </span>

                  <h2>{roleText.title}</h2>

                  <h3>{roleText.subtitle}</h3>

                  <p>{roleText.description}</p>

                  <div className="role-card-bottom">
                    <span>
                      {isSelected
                        ? t.selected
                        : roleText.choose}
                    </span>

                    <ArrowRight size={17} />
                  </div>

                </button>
              );
            })}

          </div>

        </section>

        {/* ACTION BUTTONS */}
        {selectedRole && (
          <section className="role-actions-section">

            <div className="role-action-heading">

              <div>
                <span>{t.continue}</span>

                <h2>
                  {t.continueAs}{' '}
                  {t.roles[selectedRole]?.title}
                </h2>

                <p>{t.chooseOption}</p>
              </div>

              <div className="role-action-icon">
                <CheckCircle2 size={25} />
              </div>

            </div>

            <div className="role-actions">

              {selectedRole === 'customer' && (
                <>
                  <button
                    type="button"
                    className="role-guest-button"
                    onClick={() => handleNavigation('guest')}
                  >
                    <UserRound size={19} />
                    <span>{t.guest}</span>
                    <ArrowRight size={18} />
                  </button>

                  <button
                    type="button"
                    className="role-login-button"
                    onClick={() => handleNavigation('login')}
                  >
                    <LogIn size={19} />
                    <span>{t.login}</span>
                    <ArrowRight size={18} />
                  </button>

                  <button
                    type="button"
                    className="role-register-button"
                    onClick={() => handleNavigation('register')}
                  >
                    <UserPlus size={19} />
                    <span>{t.createAccount}</span>
                    <ArrowRight size={18} />
                  </button>
                </>
              )}

              {selectedRole === 'provider' && (
                <>
                  <button
                    type="button"
                    className="role-login-button"
                    onClick={() => handleNavigation('login')}
                  >
                    <LogIn size={19} />
                    <span>{t.providerLogin}</span>
                    <ArrowRight size={18} />
                  </button>

                  <button
                    type="button"
                    className="role-register-button"
                    onClick={() => handleNavigation('register')}
                  >
                    <UserPlus size={19} />
                    <span>{t.providerRegister}</span>
                    <ArrowRight size={18} />
                  </button>
                </>
              )}

              {selectedRole === 'admin' && (
                <button
                  type="button"
                  className="role-login-button"
                  onClick={() => handleNavigation('login')}
                >
                  <ShieldCheck size={19} />
                  <span>{t.adminLogin}</span>
                  <ArrowRight size={18} />
                </button>
              )}

            </div>

            {selectedRole === 'customer' && (
              <p className="role-guest-note">
                <ShieldCheck size={15} />
                {t.guestNote}
              </p>
            )}

          </section>
        )}

        {/* FOOTER */}
        <footer className="role-footer">

          <div className="role-footer-line"></div>

          <p>{t.footer}</p>

          <span>
            © {new Date().getFullYear()} NextGarageLK
          </span>

        </footer>

      </div>
    </main>
  );
}

export default RoleSelection;
