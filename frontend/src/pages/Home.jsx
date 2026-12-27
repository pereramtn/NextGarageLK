
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

import {
  Wrench,
  BatteryCharging,
  Truck,
  Settings,
  ArrowRight,
  ShieldCheck,
  Clock,
  MapPin,
  CheckCircle2,
  CarFront,
  UserRound,
  UserPlus,
  LogIn,
  Sparkles
} from 'lucide-react';

import { Link } from 'react-router-dom';

import './Home.css';
import heroImage from '../assets/hero.png';

function Home() {
  const language = localStorage.getItem('nextgarage_language') || 'en';
  const isSinhala = language === 'si';

  const content = {
    en: {
      badge: 'YOUR ROADSIDE PARTNER',
      title: 'Vehicle Trouble?',
      highlight: 'We Are Here to Help!',
      description:
        'Find trusted nearby service providers and get the assistance you need, whenever your journey takes an unexpected turn.',
      find: 'Find Assistance',
      explore: 'Explore Services',
      trusted: 'Trusted Assistance',
      available: 'Available Support',
      nearby: 'Nearby Providers',

      roleLabel: 'GET STARTED',
      roleTitle: 'How Would You Like to Continue?',
      roleDescription:
        'Choose the option that best describes you. We will guide you to the right place.',
      customerTitle: 'Customer',
      customerSubtitle: 'Find the help you need',
      customerDescription:
        'Find nearby vehicle service providers, explore available services and request roadside assistance.',
      providerTitle: 'Service Provider',
      providerSubtitle: 'Manage your service business',
      providerDescription:
        'Manage your garage, maintain your services and receive booking requests from customers.',
      adminTitle: 'Administrator',
      adminSubtitle: 'Manage the platform',
      adminDescription:
        'Access the administration area to manage platform activities and service providers.',

      guest: 'Continue as Guest',
      login: 'Login',
      createAccount: 'Create Account',
      providerLogin: 'Provider Login',
      providerRegister: 'Register as Provider',
      adminLogin: 'Administrator Login',

      servicesLabel: 'OUR SERVICES',
      servicesTitle: 'How Can We Help You?',
      servicesDescription:
        'Explore services designed to get you back on the road.',
      findHelp: 'Find Help',

      howLabel: 'SIMPLE PROCESS',
      howTitle: 'Getting Help Is Easy',
      howDescription:
        'A simple way to connect with nearby service providers.',
      steps: [
        'Choose the assistance you need.',
        'Find nearby available service providers.',
        'Book a provider and get assistance.'
      ],

      aboutLabel: 'ABOUT NEXTGARAGE LK',
      aboutTitle: 'Making Your Journey Easier',
      aboutDescription:
        'Connect with service providers and get the vehicle assistance you need through one convenient platform.',
      floatingTitle: 'Need Assistance?',
      floatingDescription: 'Help is just a click away.',

      services: [
        {
          title: 'Vehicle Breakdown',
          description:
            'Get assistance when your vehicle breaks down unexpectedly.',
          icon: Wrench
        },
        {
          title: 'Battery Assistance',
          description:
            'Get help with battery-related vehicle problems.',
          icon: BatteryCharging
        },
        {
          title: 'Towing Service',
          description:
            'Find assistance to transport your vehicle safely.',
          icon: Truck
        },
        {
          title: 'Vehicle Repair',
          description:
            'Connect with service providers for vehicle repairs.',
          icon: Settings
        }
      ]
    },

    si: {
      badge: 'ඔබගේ මාර්ගස්ථ සහකරු',
      title: 'වාහනයේ ගැටලුවක්ද?',
      highlight: 'අපි උදව් කිරීමට සූදානම්!',
      description:
        'ඔබගේ ගමන අතරතුර ඇතිවන වාහන ගැටලු සඳහා විශ්වාසදායක සේවා සපයන්නන් සොයාගන්න.',
      find: 'සහාය ලබාගන්න',
      explore: 'සේවාවන් බලන්න',
      trusted: 'විශ්වාසදායක සහාය',
      available: 'ලබාගත හැකි සහාය',
      nearby: 'ළඟම සේවා සපයන්නන්',

      roleLabel: 'ආරම්භ කරන්න',
      roleTitle: 'ඔබ ඉදිරියට යාමට කැමති කෙසේද?',
      roleDescription:
        'ඔබට ගැළපෙන ගිණුම් වර්ගය තෝරන්න. අපි ඔබට ඉදිරියට යාමට මඟ පෙන්වන්නම්.',
      customerTitle: 'පාරිභෝගික',
      customerSubtitle: 'ඔබට අවශ්‍ය සහාය ලබාගන්න',
      customerDescription:
        'ඔබ අසල ඇති වාහන සේවා සපයන්නන් සොයාගෙන අවශ්‍ය මාර්ග සහාය ඉල්ලන්න.',
      providerTitle: 'සේවා සපයන්නා',
      providerSubtitle: 'ඔබගේ සේවා ව්‍යාපාරය කළමනාකරණය කරන්න',
      providerDescription:
        'ඔබගේ ගරාජය සහ සේවාවන් කළමනාකරණය කර පාරිභෝගික වෙන්කිරීම් ලබාගන්න.',
      adminTitle: 'පරිපාලක',
      adminSubtitle: 'පද්ධතිය කළමනාකරණය කරන්න',
      adminDescription:
        'පද්ධතියේ ක්‍රියාකාරකම් සහ සේවා සපයන්නන් කළමනාකරණය කිරීම සඳහා ප්‍රවේශ වන්න.',

      guest: 'අමුත්තෙකු ලෙස ඉදිරියට යන්න',
      login: 'පිවිසෙන්න',
      createAccount: 'ගිණුමක් සාදන්න',
      providerLogin: 'සේවා සපයන්නා ලෙස පිවිසෙන්න',
      providerRegister: 'සේවා සපයන්නෙකු ලෙස ලියාපදිංචි වන්න',
      adminLogin: 'පරිපාලක ලෙස පිවිසෙන්න',

      servicesLabel: 'අපගේ සේවාවන්',
      servicesTitle: 'ඔබට අවශ්‍ය සහාය කුමක්ද?',
      servicesDescription:
        'ඔබගේ ගමන නැවත ආරම්භ කිරීමට අවශ්‍ය සේවාව තෝරන්න.',
      findHelp: 'සහාය ලබාගන්න',

      howLabel: 'සරල ක්‍රියාවලියක්',
      howTitle: 'සහාය ලබාගැනීම පහසුයි',
      howDescription:
        'ළඟම සේවා සපයන්නන් සමඟ සම්බන්ධ වීමට සරල ක්‍රමයක්.',
      steps: [
        'ඔබට අවශ්‍ය සහාය තෝරන්න.',
        'ළඟම ලබාගත හැකි සේවා සපයන්නන් සොයන්න.',
        'සේවා සපයන්නෙකු වෙන්කරගෙන සහාය ලබාගන්න.'
      ],

      aboutLabel: 'NEXTGARAGE LK ගැන',
      aboutTitle: 'ඔබගේ ගමන පහසු කරමු',
      aboutDescription:
        'එකම වේදිකාවක් හරහා සේවා සපයන්නන් සමඟ සම්බන්ධ වී ඔබට අවශ්‍ය වාහන සහාය ලබාගන්න.',
      floatingTitle: 'සහාය අවශ්‍යද?',
      floatingDescription: 'එක් click එකකින් සහාය ලබාගන්න.',

      services: [
        {
          title: 'වාහන හදිසි සහාය',
          description: 'වාහනය හදිසියේ නතර වූ විට සහාය ලබාගන්න.',
          icon: Wrench
        },
        {
          title: 'බැටරි සහාය',
          description: 'බැටරි සම්බන්ධ ගැටලු සඳහා සහාය ලබාගන්න.',
          icon: BatteryCharging
        },
        {
          title: 'වාහන ඇදගෙන යාම',
          description: 'වාහනය ආරක්ෂිතව ප්‍රවාහනය කිරීමට සහාය ලබාගන්න.',
          icon: Truck
        },
        {
          title: 'වාහන අලුත්වැඩියාව',
          description: 'වාහන අලුත්වැඩියා සේවා සපයන්නන් සොයාගන්න.',
          icon: Settings
        }
      ]
    }
  };

  const t = content[language] || content.en;

  const roles = [
    {
      id: 'customer',
      icon: CarFront,
      title: t.customerTitle,
      subtitle: t.customerSubtitle,
      description: t.customerDescription,
      className: 'home-role-customer'
    },
    {
      id: 'provider',
      icon: Wrench,
      title: t.providerTitle,
      subtitle: t.providerSubtitle,
      description: t.providerDescription,
      className: 'home-role-provider'
    },
    {
      id: 'admin',
      icon: ShieldCheck,
      title: t.adminTitle,
      subtitle: t.adminSubtitle,
      description: t.adminDescription,
      className: 'home-role-admin'
    }
  ];

  const handleRoleNavigation = (role, page) => {
    localStorage.setItem('nextgarage_role', role);

    if (page === 'guest') {
      window.location.href = '/guest-home';
      return;
    }

    window.location.href = `/${page}?role=${role}`;
  };

  return (
    <>
      <Navbar />

      <main className="home-main">

        {/* HERO SECTION */}
        <section className="hero-section" id="home">
          <div className="hero-container">

            <div className="hero-content">
              <span className="hero-badge">
                <ShieldCheck size={17} />
                {t.badge}
              </span>

              <h1>
                {t.title}
                <span>{t.highlight}</span>
              </h1>

              <p className="hero-description">
                {t.description}
              </p>

              <div className="hero-buttons">
                <a href="#roles" className="hero-primary-button">
                  {t.find}
                  <ArrowRight size={19} />
                </a>

                <a href="#services" className="hero-secondary-button">
                  {t.explore}
                </a>
              </div>

              <div className="hero-features">
                <div>
                  <ShieldCheck size={21} />
                  <span>{t.trusted}</span>
                </div>

                <div>
                  <Clock size={21} />
                  <span>{t.available}</span>
                </div>

                <div>
                  <MapPin size={21} />
                  <span>{t.nearby}</span>
                </div>
              </div>
            </div>

            {/* HERO IMAGE */}
            <div className="hero-visual">
              <div className="hero-image-wrapper">
                <img
                  className="hero-image"
                  src={heroImage}
                  alt="Vehicle mechanic providing roadside assistance"
                />

                <div className="hero-image-overlay"></div>

                <div className="hero-image-caption">
                  <span className="hero-caption-icon">
                    <CheckCircle2 size={24} />
                  </span>

                  <div>
                    <strong>{t.floatingTitle}</strong>
                    <small>{t.floatingDescription}</small>
                  </div>
                </div>
              </div>

              <div className="hero-decoration hero-decoration-one"></div>
              <div className="hero-decoration hero-decoration-two"></div>
            </div>

          </div>
        </section>

        {/* ROLE SELECTION SECTION */}
        <section className="home-role-section" id="roles">

          <div className="home-role-heading">
            <span className="home-role-label">
              <Sparkles size={15} />
              {t.roleLabel}
            </span>

            <h2>{t.roleTitle}</h2>
            <p>{t.roleDescription}</p>
          </div>

          <div className="home-role-grid">

            {roles.map((role) => {
              const Icon = role.icon;

              return (
                <article
                  className={`home-role-card ${role.className}`}
                  key={role.id}
                >
                  <div className="home-role-card-top">
                    <div className="home-role-icon">
                      <Icon size={30} strokeWidth={1.8} />
                    </div>

                    <span className="home-role-arrow">
                      <ArrowRight size={19} />
                    </span>
                  </div>

                  <h3>{role.title}</h3>
                  <h4>{role.subtitle}</h4>
                  <p className="home-role-description">
                    {role.description}
                  </p>

                  <div className="home-role-actions">

                    {role.id === 'customer' && (
                      <>
                        <button
                          type="button"
                          className="home-role-button home-role-primary"
                          onClick={() => handleRoleNavigation('customer', 'guest')}
                        >
                          <UserRound size={17} />
                          {t.guest}
                        </button>

                        <div className="home-role-button-row">
                          <button
                            type="button"
                            className="home-role-button home-role-secondary"
                            onClick={() => handleRoleNavigation('customer', 'login')}
                          >
                            <LogIn size={17} />
                            {t.login}
                          </button>

                          <button
                            type="button"
                            className="home-role-button home-role-outline"
                            onClick={() => handleRoleNavigation('customer', 'register')}
                          >
                            <UserPlus size={17} />
                            {t.createAccount}
                          </button>
                        </div>
                      </>
                    )}

                    {role.id === 'provider' && (
                      <>
                        <button
                          type="button"
                          className="home-role-button home-role-primary"
                          onClick={() => handleRoleNavigation('provider', 'login')}
                        >
                          <LogIn size={17} />
                          {t.providerLogin}
                        </button>

                        <button
                          type="button"
                          className="home-role-button home-role-outline"
                          onClick={() => handleRoleNavigation('provider', 'register')}
                        >
                          <UserPlus size={17} />
                          {t.providerRegister}
                        </button>
                      </>
                    )}

                    {role.id === 'admin' && (
                      <button
                        type="button"
                        className="home-role-button home-role-primary"
                        onClick={() => handleRoleNavigation('admin', 'login')}
                      >
                        <ShieldCheck size={17} />
                        {t.adminLogin}
                      </button>
                    )}

                  </div>
                </article>
              );
            })}

          </div>
        </section>

        {/* SERVICES SECTION */}
        <section className="services-section" id="services">
          <div className="section-heading">
            <span className="section-label">
              {t.servicesLabel}
            </span>

            <h2>{t.servicesTitle}</h2>
            <p>{t.servicesDescription}</p>
          </div>

          <div className="services-grid">
            {t.services.map((service, index) => {
              const Icon = service.icon;

              return (
                <article className="service-card" key={index}>
                  <div className="service-icon">
                    <Icon size={30} />
                  </div>

                  <h3>{service.title}</h3>
                  <p>{service.description}</p>

                  <a href="#account-types" className="service-link">
                    {t.findHelp}
                    <ArrowRight size={17} />
                  </a>
                </article>
              );
            })}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="how-section" id="how-it-works">
          <div className="section-heading">
            <span className="section-label">
              {t.howLabel}
            </span>

            <h2>{t.howTitle}</h2>
            <p>{t.howDescription}</p>
          </div>

          <div className="steps-grid">
            {t.steps.map((step, index) => (
              <div className="step-card" key={index}>
                <span className="step-number">
                  0{index + 1}
                </span>

                <p>{step}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ABOUT SECTION */}
        <section className="about-section" id="about">
          <div>
            <span className="about-label">
              {t.aboutLabel}
            </span>

            <h2>{t.aboutTitle}</h2>

            <p>{t.aboutDescription}</p>
          </div>

          <div className="about-icon">
            <ShieldCheck size={75} strokeWidth={1.3} />
          </div>
        </section>

      </main>

      <Footer />
    </>
  );
}

export default Home;
