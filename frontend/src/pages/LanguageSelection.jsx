
import { useState } from 'react';
import logo from '../assets/logo.png';
import { useNavigate } from 'react-router-dom';
import { Globe2, ArrowRight, Check, ShieldCheck } from 'lucide-react';

import VehicleAnimation from '../components/VehicleAnimation';
import './LanguageSelection.css';

function LanguageSelection() {
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [logoError, setLogoError] = useState(false);

  const navigate = useNavigate();

  const languages = [
    {
      code: 'si',
      name: 'සිංහල',
      subtitle: 'Sinhala',
      greeting: 'ආයුබෝවන්!',
      description: 'ඔබගේ ගමනට අපි සූදානම්.'
    },
    {
      code: 'en',
      name: 'English',
      subtitle: 'English',
      greeting: 'Welcome!',
      description: 'We are ready for your journey.'
    }
  ];

  const handleContinue = () => {
    if (!selectedLanguage) return;

    localStorage.setItem('nextgarage_language', selectedLanguage);

    navigate('/home');
  };

  return (
    <main className="language-page">

      <div className="language-background-shape shape-one"></div>
      <div className="language-background-shape shape-two"></div>

      <section className="language-container">

        {/* Logo */}
        <header className="language-header">
          <div className="language-logo">
  {!logoError ? (
    <img
      src={logo}
      alt="NextGarage logo"
      onError={() => setLogoError(true)}
    />
  ) : (
    <div className="logo-placeholder">
      <ShieldCheck size={35} />
      <span>Add your logo</span>
    </div>
  )}
</div>

          <div className="language-header-label">
            <Globe2 size={17} />
            <span>LANGUAGE SETTINGS</span>
          </div>
        </header>

        {/* Welcome Content */}
        <div className="language-content">

          <div className="language-welcome">
            <span className="welcome-tag">
              <span className="welcome-tag-dot"></span>
              YOUR JOURNEY STARTS HERE
            </span>

            <h1>
              {selectedLanguage
                ? languages.find(
                    (lang) => lang.code === selectedLanguage
                  )?.greeting
                : 'Welcome to a better journey!'}
            </h1>

            <p>
              {selectedLanguage
                ? languages.find(
                    (lang) => lang.code === selectedLanguage
                  )?.description
                : 'Choose your preferred language and let us help you find the right vehicle services.'}
            </p>
          </div>

          {/* Vehicle Animation */}
          <VehicleAnimation />

          {/* Language Selection */}
          <div className="language-choice-section">

            <div className="language-section-heading">
              <h2>Select Your Language</h2>
              <p>ඔබ කැමති භාෂාව තෝරන්න</p>
            </div>

            <div className="language-options">

              {languages.map((language) => (
                <button
                  type="button"
                  key={language.code}
                  className={`language-card ${
                    selectedLanguage === language.code
                      ? 'selected'
                      : ''
                  }`}
                  onClick={() =>
                    setSelectedLanguage(language.code)
                  }
                >
                  <div className="language-card-content">
                    <span className="language-card-name">
                      {language.name}
                    </span>

                    <span className="language-card-subtitle">
                      {language.subtitle}
                    </span>
                  </div>

                  <span className="language-check">
                    {selectedLanguage === language.code ? (
                      <Check size={17} />
                    ) : null}
                  </span>
                </button>
              ))}

            </div>

            <button
              type="button"
              className="language-continue-btn"
              disabled={!selectedLanguage}
              onClick={handleContinue}
            >
              Continue
              <ArrowRight size={19} />
            </button>

            <div className="language-footer-note">
              <ShieldCheck size={15} />
              <span>Your preferred language will be saved.</span>
            </div>

          </div>

        </div>

        <footer className="language-bottom">
          <span>MADE FOR YOUR JOURNEY</span>
          <span>•</span>
          <span>ROAD ASSISTANCE & VEHICLE SERVICES</span>
        </footer>

      </section>
    </main>
  );
}

export default LanguageSelection;
