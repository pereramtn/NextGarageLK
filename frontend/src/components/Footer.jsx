
import {
  MapPin,
  Phone,
  Mail,
  ArrowUp
} from 'lucide-react';

import logo from '../assets/logo3.webp';
import './Footer.css';

function Footer() {
  const language = localStorage.getItem('nextgarage_language') || 'en';

  const content = {
    en: {
      description: 'Reliable roadside assistance and vehicle services, whenever and wherever you need us.',
      quickLinks: 'Quick Links',
      home: 'Home',
      services: 'Our Services',
      about: 'About Us',
      contact: 'Contact Us',
      contactTitle: 'Get In Touch',
      location: 'Sri Lanka',
      phone: 'Contact support',
      email: 'Email support',
      bottom: 'All rights reserved.',
      tagline: 'Your journey matters. We are here to help.'
    },
    si: {
      description: 'ඔබට අවශ්‍ය ඕනෑම වෙලාවක, ඕනෑම තැනක විශ්වාසදායක මාර්ගස්ථ සහාය සහ වාහන සේවා.',
      quickLinks: 'ඉක්මන් සබැඳි',
      home: 'මුල් පිටුව',
      services: 'අපගේ සේවාවන්',
      about: 'අප ගැන',
      contact: 'සම්බන්ධ වන්න',
      contactTitle: 'අප හා සම්බන්ධ වන්න',
      location: 'ශ්‍රී ලංකාව',
      phone: 'පාරිභෝගික සහාය',
      email: 'විද්‍යුත් තැපෑල',
      bottom: 'සියලුම හිමිකම් ඇවිරිණි.',
      tagline: 'ඔබගේ ගමන අපට වැදගත්.'
    }
  };

  const t = content[language];

  return (
    <footer className="main-footer" id="contact">
      <div className="footer-container">

        <div className="footer-main">

          {/* Logo and description */}
          <div className="footer-brand">
            <a href="#home" className="footer-logo">
              <img src={logo} alt="NextGarage logo" />
            </a>

            <p>{t.description}</p>

            <div className="footer-socials">
  <a href="#facebook" aria-label="Facebook">Facebook</a>
  <a href="#instagram" aria-label="Instagram">Instagram</a>
</div>
          </div>

          {/* Quick Links */}
          <div className="footer-links">
            <h3>{t.quickLinks}</h3>
            <a href="#home">{t.home}</a>
            <a href="#services">{t.services}</a>
            <a href="#about">{t.about}</a>
            <a href="#contact">{t.contact}</a>
          </div>

          {/* Contact */}
          <div className="footer-contact">
            <h3>{t.contactTitle}</h3>

            <div className="footer-contact-item">
              <MapPin size={17} />
              <span>{t.location}</span>
            </div>

            <div className="footer-contact-item">
              <Phone size={17} />
              <span>{t.phone}</span>
            </div>

            <div className="footer-contact-item">
              <Mail size={17} />
              <span>{t.email}</span>
            </div>
          </div>

        </div>

        <div className="footer-bottom">
          <p>
            © {new Date().getFullYear()} NextGarageLK. {t.bottom}
          </p>

          <span>{t.tagline}</span>

          <button
            type="button"
            className="footer-back-top"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Back to top"
          >
            <ArrowUp size={18} />
          </button>
        </div>

      </div>
    </footer>
  );
}

export default Footer;
