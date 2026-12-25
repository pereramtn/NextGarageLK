
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Menu,
  X,
  Languages
} from 'lucide-react';

import logo from '../assets/logo3.webp';
import './Navbar.css';

function Navbar() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const language =
    localStorage.getItem('nextgarage_language') || 'en';

  const translations = {
    en: {
      home: 'Home',
      services: 'Services',
      howItWorks: 'How It Works',
      about: 'About Us',
      contact: 'Contact',
      selectRole: 'Select Role',
      changeLanguage: 'Change Language',
      menu: 'Toggle navigation menu'
    },
    si: {
      home: 'මුල් පිටුව',
      services: 'සේවාවන්',
      howItWorks: 'ක්‍රියා කරන ආකාරය',
      about: 'අප ගැන',
      contact: 'සම්බන්ධ වන්න',
      selectRole: 'භූමිකාව තෝරන්න',
      changeLanguage: 'භාෂාව වෙනස් කරන්න',
      menu: 'Navigation menu එක විවෘත කරන්න'
    }
  };

  const t = translations[language] || translations.en;

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const goToLanguageSelection = () => {
    closeMenu();
    navigate('/');
  };

  const goToRoleSelection = () => {
  closeMenu();

  if (window.location.pathname === '/home') {
    document.getElementById('roles')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  } else {
    navigate('/home#roles');
  }
};
  return (
    <header className="main-navbar">
      <div className="navbar-container">

        {/* LOGO */}
        <a
          href="/home"
          className="navbar-logo"
          onClick={closeMenu}
        >
          <img src={logo} alt="NextGarage logo" />
        </a>

        {/* NAVIGATION LINKS */}
        <nav className={`navbar-links ${menuOpen ? 'active' : ''}`}>
          <a href="#home" onClick={closeMenu}>
            {t.home}
          </a>

          <a href="#services" onClick={closeMenu}>
            {t.services}
          </a>

          <a href="#how-it-works" onClick={closeMenu}>
            {t.howItWorks}
          </a>

          <a href="#about" onClick={closeMenu}>
            {t.about}
          </a>

          <a href="#contact" onClick={closeMenu}>
            {t.contact}
          </a>
        </nav>

        {/* RIGHT SIDE ACTIONS */}
        <div className="navbar-actions">

          <button
            type="button"
            className="navbar-language-button"
            onClick={goToLanguageSelection}
          >
            <Languages size={17} />
            <span>{t.changeLanguage}</span>
          </button>

          <button
            type="button"
            className="navbar-help-button"
            onClick={goToRoleSelection}
          >
            {t.selectRole}
          </button>

          <button
            type="button"
            className="navbar-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={t.menu}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={25} /> : <Menu size={25} />}
          </button>

        </div>
      </div>
    </header>
  );
}

export default Navbar;
