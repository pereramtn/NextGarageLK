
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';


import {
  CarFront,
  Wrench,
  BatteryCharging,
  Truck,
  Settings,
  MapPin,
  Search,
  ArrowRight,
  ShieldCheck,
  Clock3,
  Star,
  LogIn,
  LocateFixed,
  LoaderCircle,
  Building2,
  CheckCircle2,
  AlertCircle,
  Navigation,
  ClipboardCheck,
  RefreshCw,
  X,
  Phone,
  User,
  CalendarClock,
  Receipt,
  CircleDollarSign,
  MapPinned,
  Ban,
  MessageSquareWarning
} from 'lucide-react';

import {
  Menu,
  Languages
} from 'lucide-react';
import Footer from '../components/Footer';

import logo from '../assets/logo3.webp';
import heroImage from '../assets/hero.png';
import './GuestHome.css';



const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const SOCKET_BASE = API_BASE.replace(/\/api\/?$/, '');

const ACTIVE_BOOKING_KEY = 'nextgarage_guest_active_booking';

const SERVICE_CATEGORIES = [
  { id: 'breakdown', icon: CarFront },
  { id: 'battery', icon: BatteryCharging },
  { id: 'towing', icon: Truck },
  { id: 'repair', icon: Wrench }
];

const getId = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value._id || value.id || '';
};

const getProviderServices = (provider) => {
  const list =
    provider.services ||
    provider.availableServices ||
    provider.serviceDetails ||
    [];

  return Array.isArray(list) ? list : [];
};

const getProviderName = (provider) =>
  provider.businessName ||
  provider.businessDetails?.businessName ||
  provider.name ||
  'Service Provider';

const getServiceName = (service) =>
  service.serviceName ||
  service.name ||
  service.title ||
  service.category ||
  'Vehicle Service';

const getBookingObject = (response) => {
  return (
    response?.booking ||
    response?.data?.booking ||
    response?.data ||
    response ||
    {}
  );
};


const getStatusLabel = (status) => {
  const labels = {
    pending: 'Pending',
    accepted: 'Accepted',
    rejected: 'Rejected',
    in_progress: 'Service in Progress',
    awaiting_price_confirmation: 'Awaiting Price Confirmation',
    price_disputed: 'Price Disputed',
    completed: 'Completed',
    cancelled: 'Cancelled'
  };

  return labels[status] || status || 'Pending';
};

const createSecureToken = () => {
  if (!window.crypto?.getRandomValues) {
    throw new Error('Secure token generation is not supported by this browser.');
  }

  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

const createIdempotencyKey = () => {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `guest-${Date.now()}-${createSecureToken().slice(0, 20)}`;
};

function GuestHome() {
  const navigate = useNavigate();

  const [language, setLanguage] = useState(
    localStorage.getItem('nextgarage_language') || 'en'
  );

  const [menuOpen, setMenuOpen] = useState(false);

  const changeLanguage = () => {
    const newLanguage = language === 'en' ? 'si' : 'en';

    localStorage.setItem('nextgarage_language', newLanguage);
    setLanguage(newLanguage);
    setMenuOpen(false);
  };

  const goToCustomerLogin = () => {
    localStorage.setItem('nextgarage_role', 'customer');
    navigate('/login?role=customer');
  };

  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState(null);
  const [selectedService, setSelectedService] = useState('all');

  const [locationStatus, setLocationStatus] = useState('loading');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');

  const [providers, setProviders] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [selectedProvider, setSelectedProvider] = useState(null);
  const [selectedProviderService, setSelectedProviderService] =
    useState(null);

  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');

  const [bookingForm, setBookingForm] = useState({
    customerName: '',
    customerPhone: '',
    vehicleType: '',
    vehicleNumber: '',
    issueDescription: ''
  });

  const [activeBooking, setActiveBooking] = useState(null);
  const [bookingRefreshing, setBookingRefreshing] = useState(false);
  const [bookingActionLoading, setBookingActionLoading] = useState(false);
  const [bookingActionError, setBookingActionError] = useState('');
  const [disputeReason, setDisputeReason] = useState('');

// =====================================
// REFS
// =====================================

const lastGeocodeRef = useRef(null);
const activeBookingRef = useRef(null);

// Nearby provider search refs
const searchControllerRef = useRef(null);
const activeSearchKeyRef = useRef('');
const categorySearchTimerRef = useRef(null);

  const isSinhala = language === 'si';

  // =====================================
  // TRANSLATIONS
  // =====================================

  const t = useMemo(() => {
    const translations = {
      en: {
        nav: {
          home: 'Home',
          services: 'Services',
          how: 'How It Works',
          about: 'About Us',
          contact: 'Contact',
          changeLanguage: 'Change Language',
          login: 'Login'
        },
        hero: {
          badge: 'Reliable Vehicle Assistance',
          title: 'Vehicle Trouble?',
          highlight: " We've Got You Covered.",
          description:
            'Find trusted vehicle assistance and service providers whenever you need help. Explore and request services without creating an account.',
          location: 'Enter or detect your location',
          find: 'Find Services',
          easy: 'Easy Access',
          convenient: 'Convenient Service',
          imageTitle: 'Need Vehicle Assistance?',
          imageSubtitle: 'Explore services near you',
          trusted: 'Trusted Assistance',
          detected: 'Your current location has been detected.',
          detecting: 'Detecting your location...',
          finding: 'Finding your area name...',
          denied: 'Location permission was denied.',
          unavailable: 'Your location is currently unavailable.',
          unsupported: 'Geolocation is not supported by this browser.',
          addressError: 'Could not find your area name.',
          retry: 'Detect My Location',
          manual: 'Allow location access to find nearby service providers.',
          coordinates: 'GPS coordinates:',
          enterLocation: 'Please detect your GPS location before searching.',
          searching: 'Searching for nearby service providers...',
          noProviders: 'No available service providers found within 10 km.',
          searchError: 'Unable to search providers. Please try again.',
          radius: 'Searching within 10 km of your location.'
        },
        services: {
          label: 'OUR SERVICES',
          title: 'What Help Do You Need?',
          description:
            'Choose a vehicle assistance category and discover available service providers near you.',
          all: 'All Services',
          explore: 'Find Providers',
          items: {
            breakdown: {
              title: 'Breakdown Assistance',
              description: 'Get help when your vehicle breaks down unexpectedly.'
            },
            battery: {
              title: 'Battery Assistance',
              description: 'Get support for battery problems and jump starts.'
            },
            towing: {
              title: 'Towing Services',
              description: 'Find towing assistance when your vehicle cannot move.'
            },
            repair: {
              title: 'Vehicle Repair',
              description: 'Find help for vehicle repair and maintenance.'
            }
          }
        },
        results: {
          title: 'Nearby Service Providers',
          description: 'Available providers near your current location.',
          count: 'providers found',
          noServices: 'No matching services available.',
          distance: 'Distance',
          rating: 'Rating',
          available: 'Available',
          book: 'Book This Service',
          noResults: 'No providers found. Try another service category.',
          searchAgain: 'Search Again',
          garage: 'Garage',
          service: 'Service'
        },
        booking: {
          title: 'Request Vehicle Assistance',
          subtitle: 'Enter your details to create a guest booking.',
          name: 'Your Name',
          phone: 'Phone Number',
          vehicleType: 'Vehicle Type',
          vehicleNumber: 'Vehicle Number',
          issue: 'Describe Your Vehicle Problem',
          namePlaceholder: 'Enter your full name',
          phonePlaceholder: 'Enter your phone number',
          vehiclePlaceholder: 'e.g. Car, Motorcycle, Van',
          numberPlaceholder: 'e.g. WP ABC-1234',
          issuePlaceholder: 'Describe the issue you are facing...',
          submit: 'Confirm Booking',
          submitting: 'Submitting Booking...',
          cancel: 'Cancel',
          required: 'Please fill in all required fields.',
          invalidPhone: 'Please enter a valid phone number.',
          success: 'Booking Submitted Successfully!',
          error: 'Unable to submit booking. Please try again.'
        },
        tracking: {
          title: 'Your Guest Booking',
          subtitle: 'Track your service request without creating an account.',
          bookingNumber: 'Booking Number',
          provider: 'Service Provider',
          status: 'Current Status',
          refresh: 'Refresh Status',
          refreshing: 'Refreshing...',
          employee: 'Assigned Employee',
          employeeName: 'Employee Name',
          employeePhone: 'Employee Contact',
          stage: 'Service Stage',
          travelling: 'Employee is travelling to your location',
          working: 'Service in progress',
          finished: 'Service finished',
          noEmployee: 'Employee details will appear after provider acceptance.',
          rejected: 'Your request was rejected by the provider.',
          cancelled: 'This booking has been cancelled.',
          pending: 'Waiting for provider response.',
          accepted: 'Your booking has been accepted.',
          noTracking: 'Live employee location is not available yet.',
          liveLocation: 'Live Employee Location',
          openMap: 'Open Map',
          billTitle: 'Final Service Bill',
          garageFee: 'Garage Fee',
          travelFee: 'Travel Fee',
          subtotal: 'Subtotal',
          discount: 'Discount',
          total: 'Final Amount',
          confirmPrice: 'Confirm Price',
          disputePrice: 'Dispute Price',
          disputePlaceholder: 'Explain why you disagree with the price...',
          sendDispute: 'Submit Dispute',
          confirmMessage: 'Are you sure you want to confirm this final price?',
          confirmSuccess: 'Price confirmed successfully.',
          disputeSuccess: 'Your price dispute has been submitted.',
          cancelBooking: 'Cancel Booking',
          cancelConfirm: 'Are you sure you want to cancel this booking?',
          cancelSuccess: 'Booking cancelled successfully.',
          completed: 'Your booking has been completed.',
          receipt: 'View Receipt',
          noBill: 'The final bill will appear after the provider submits it.',
          restore: 'Restoring your booking...',
          retry: 'Retry Booking Request',
          clear: 'Remove Saved Booking',
          clearConfirm: 'Remove this booking from this browser?',
          actionError: 'Unable to complete this action. Please try again.',
          priceDisputed: 'Your price dispute is being reviewed.',
          lastUpdated: 'Last updated',
          paymentMethod: 'Payment Method',
          locationUnavailable: 'Location coordinates are not available.',
          trackingConnected: 'Live tracking connected.',
          trackingConnecting: 'Connecting to live tracking...',
          trackingDisconnected: 'Live tracking disconnected. Status will still refresh automatically.',
          reasonRequired: 'Please enter a reason for disputing the price.'
        },
        how: {
          label: 'SIMPLE PROCESS',
          title: 'How It Works',
          description: 'Getting vehicle assistance should be simple and convenient.',
          steps: [
            {
              title: 'Explore Services',
              description: 'Browse the vehicle assistance services you need.'
            },
            {
              title: 'Find Assistance',
              description: 'Search for suitable service providers near your location.'
            },
            {
              title: 'Request a Service',
              description: 'Submit your booking without creating an account.'
            }
          ]
        },
        about: {
          label: 'ABOUT NEXTGARAGELK',
          title: 'Vehicle Assistance Made Easier',
          description:
            'NextGarageLK helps vehicle owners discover vehicle assistance and connect with service providers. Start exploring and booking as a guest without creating an account.'
        }
      },

      si: {
        nav: {
          home: 'මුල් පිටුව',
          services: 'සේවාවන්',
          how: 'ක්‍රියා කරන ආකාරය',
          about: 'අප ගැන',
          contact: 'සම්බන්ධ වන්න',
          changeLanguage: 'භාෂාව වෙනස් කරන්න',
          login: 'පිවිසෙන්න'
        },
        hero: {
          badge: 'විශ්වාසදායක වාහන සහාය',
          title: 'වාහනයේ හදිසි දෝෂයක්ද?',
          highlight: ' අපි ඔබට සහාය වන්නෙමු.',
          description:
            'ඔබට අවශ්‍ය ඕනෑම අවස්ථාවක විශ්වාසදායක වාහන සහාය සහ සේවා සපයන්නන් සොයාගන්න. ගිණුමක් නොමැතිව සේවා ඉල්ලන්න.',
          location: 'ඔබගේ ස්ථානය ඇතුළත් කරන්න',
          find: 'සේවාවන් සොයන්න',
          easy: 'පහසු ප්‍රවේශය',
          convenient: 'පහසු සේවාව',
          imageTitle: 'වාහන සහායක් අවශ්‍යද?',
          imageSubtitle: 'ඔබ අසල සේවාවන් සොයාගන්න',
          trusted: 'විශ්වාසදායක සහාය',
          detected: 'ඔබගේ වත්මන් ස්ථානය හඳුනාගෙන ඇත.',
          detecting: 'ඔබගේ ස්ථානය සොයමින්...',
          finding: 'ඔබගේ ප්‍රදේශයේ නම සොයමින්...',
          denied: 'ස්ථාන අවසරය ලබාදී නොමැත.',
          unavailable: 'දැනට ඔබගේ ස්ථානය ලබාගත නොහැක.',
          unsupported: 'මෙම browser එකෙන් ස්ථානය ලබාගැනීමට සහාය නොදක්වයි.',
          addressError: 'ඔබගේ ප්‍රදේශයේ නම ලබාගත නොහැක.',
          retry: 'මගේ ස්ථානය හඳුනාගන්න',
          manual: 'අසල සේවා සපයන්නන් සෙවීමට ස්ථාන අවසරය ලබාදෙන්න.',
          coordinates: 'GPS ඛණ්ඩාංක:',
          enterLocation: 'සේවා සෙවීමට පෙර GPS ස්ථානය හඳුනාගන්න.',
          searching: 'ආසන්න සේවා සපයන්නන් සොයමින්...',
          noProviders: 'කිලෝමීටර් 10 ඇතුළත සේවා සපයන්නන් හමු නොවීය.',
          searchError: 'සේවා සපයන්නන් සෙවීමට නොහැකි විය. නැවත උත්සාහ කරන්න.',
          radius: 'ඔබගේ ස්ථානයේ සිට කිලෝමීටර් 10 ඇතුළත සොයයි.'
        },
        services: {
          label: 'අපගේ සේවාවන්',
          title: 'ඔබට අවශ්‍ය සහාය කුමක්ද?',
          description: 'ඔබට අවශ්‍ය වාහන සහාය සේවාව තෝරාගෙන ආසන්න සේවා සපයන්නන් සොයාගන්න.',
          all: 'සියලුම සේවාවන්',
          explore: 'සේවා සපයන්නන් සොයන්න',
          items: {
            breakdown: {
              title: 'හදිසි වාහන සහාය',
              description: 'වාහනය හදිසියේ ක්‍රියා විරහිත වූ විට සහාය ලබාගන්න.'
            },
            battery: {
              title: 'බැටරි සහාය',
              description: 'බැටරි දෝෂ සහ බැටරිය පණගැන්වීම සඳහා සහාය ලබාගන්න.'
            },
            towing: {
              title: 'වාහන ඇදගෙන යාම',
              description: 'ධාවනය කළ නොහැකි වාහන සඳහා ඇදගෙන යාමේ සහාය ලබාගන්න.'
            },
            repair: {
              title: 'වාහන අලුත්වැඩියාව',
              description: 'වාහන අලුත්වැඩියා සහ නඩත්තු සේවා ලබාගන්න.'
            }
          }
        },
        results: {
          title: 'ඔබ අසල සේවා සපයන්නන්',
          description: 'ඔබගේ වත්මන් ස්ථානයට ආසන්න සේවා සපයන්නන්.',
          count: 'සේවා සපයන්නන් හමු විය',
          noServices: 'ගැළපෙන සේවාවන් නොමැත.',
          distance: 'දුර',
          rating: 'ශ්‍රේණිගත කිරීම',
          available: 'ලබාගත හැකිය',
          book: 'මෙම සේවාව වෙන්කරන්න',
          noResults: 'සේවා සපයන්නන් හමු නොවීය. වෙනත් සේවා වර්ගයක් තෝරන්න.',
          searchAgain: 'නැවත සොයන්න',
          garage: 'ගරාජය',
          service: 'සේවාව'
        },
        booking: {
          title: 'වාහන සහායක් ඉල්ලන්න',
          subtitle: 'Guest booking එක සඳහා ඔබගේ තොරතුරු ඇතුළත් කරන්න.',
          name: 'ඔබගේ නම',
          phone: 'දුරකථන අංකය',
          vehicleType: 'වාහන වර්ගය',
          vehicleNumber: 'වාහන අංකය',
          issue: 'වාහනයේ ගැටලුව විස්තර කරන්න',
          namePlaceholder: 'සම්පූර්ණ නම ඇතුළත් කරන්න',
          phonePlaceholder: 'දුරකථන අංකය ඇතුළත් කරන්න',
          vehiclePlaceholder: 'උදා: Car, Motorcycle, Van',
          numberPlaceholder: 'උදා: WP ABC-1234',
          issuePlaceholder: 'ඔබගේ වාහනයේ ගැටලුව විස්තර කරන්න...',
          submit: 'Booking එක තහවුරු කරන්න',
          submitting: 'Booking එක යවමින්...',
          cancel: 'අවලංගු කරන්න',
          required: 'අවශ්‍ය සියලුම තොරතුරු ඇතුළත් කරන්න.',
          invalidPhone: 'නිවැරදි දුරකථන අංකයක් ඇතුළත් කරන්න.',
          success: 'Booking එක සාර්ථකව යවන ලදී!',
          error: 'Booking එක යැවීමට නොහැකි විය. නැවත උත්සාහ කරන්න.'
        },
        tracking: {
          title: 'ඔබගේ Guest Booking එක',
          subtitle: 'ගිණුමක් නොමැතිව ඔබගේ සේවා ඉල්ලීම නිරීක්ෂණය කරන්න.',
          bookingNumber: 'Booking අංකය',
          provider: 'සේවා සපයන්නා',
          status: 'වත්මන් තත්ත්වය',
          refresh: 'තත්ත්වය යාවත්කාලීන කරන්න',
          refreshing: 'යාවත්කාලීන කරමින්...',
          employee: 'පවරා ඇති සේවකයා',
          employeeName: 'සේවකයාගේ නම',
          employeePhone: 'සේවකයාගේ දුරකථන අංකය',
          stage: 'සේවා අදියර',
          travelling: 'සේවකයා ඔබ සිටින ස්ථානයට පැමිණෙමින් සිටී',
          working: 'සේවාව සිදු කරමින් පවතී',
          finished: 'සේවාව අවසන්',
          noEmployee: 'Provider විසින් booking එක භාරගත් පසු සේවක විස්තර පෙන්වයි.',
          rejected: 'ඔබගේ ඉල්ලීම සේවා සපයන්නා විසින් ප්‍රතික්ෂේප කර ඇත.',
          cancelled: 'මෙම booking එක අවලංගු කර ඇත.',
          pending: 'සේවා සපයන්නාගේ ප්‍රතිචාරය බලාපොරොත්තුවෙන් සිටී.',
          accepted: 'ඔබගේ booking එක භාරගෙන ඇත.',
          noTracking: 'දැනට සේවකයාගේ සජීවී ස්ථානය ලබාගත නොහැක.',
          liveLocation: 'සේවකයාගේ සජීවී ස්ථානය',
          openMap: 'සිතියම විවෘත කරන්න',
          billTitle: 'අවසන් සේවා බිල්පත',
          garageFee: 'ගරාජ් ගාස්තුව',
          travelFee: 'ගමන් ගාස්තුව',
          subtotal: 'එකතුව',
          discount: 'වට්ටම',
          total: 'අවසන් මුදල',
          confirmPrice: 'මිල තහවුරු කරන්න',
          disputePrice: 'මිල පිළිබඳ විරෝධතාවක්',
          disputePlaceholder: 'මිල සම්බන්ධයෙන් ඔබ එකඟ නොවන හේතුව සඳහන් කරන්න...',
          sendDispute: 'විරෝධතාව යවන්න',
          confirmMessage: 'මෙම අවසන් මිල තහවුරු කිරීමට ඔබට අවශ්‍යද?',
          confirmSuccess: 'මිල සාර්ථකව තහවුරු කරන ලදී.',
          disputeSuccess: 'ඔබගේ මිල පිළිබඳ විරෝධතාව යවන ලදී.',
          cancelBooking: 'Booking එක අවලංගු කරන්න',
          cancelConfirm: 'මෙම booking එක අවලංගු කිරීමට ඔබට අවශ්‍යද?',
          cancelSuccess: 'Booking එක අවලංගු කරන ලදී.',
          completed: 'ඔබගේ booking එක සම්පූර්ණ කර ඇත.',
          receipt: 'බිල්පත බලන්න',
          noBill: 'සේවා සපයන්නා අවසන් බිල්පත යැවූ පසු මෙහි පෙන්වයි.',
          restore: 'ඔබගේ booking එක නැවත ලබාගනිමින්...',
          retry: 'Booking ඉල්ලීම නැවත යවන්න',
          clear: 'සුරැකි Booking එක ඉවත් කරන්න',
          clearConfirm: 'මෙම browser එකෙන් booking තොරතුරු ඉවත් කරන්නද?',
          actionError: 'මෙම ක්‍රියාව සිදු කළ නොහැක. නැවත උත්සාහ කරන්න.',
          priceDisputed: 'ඔබගේ මිල පිළිබඳ විරෝධතාව පරීක්ෂා කරමින් පවතී.',
          lastUpdated: 'අවසන් යාවත්කාලීන කිරීම',
          paymentMethod: 'ගෙවීමේ ක්‍රමය',
          locationUnavailable: 'ස්ථාන ඛණ්ඩාංක ලබාගත නොහැක.',
          trackingConnected: 'සජීවී tracking සම්බන්ධ වී ඇත.',
          trackingConnecting: 'සජීවී tracking සම්බන්ධ කරමින්...',
          trackingDisconnected: 'සජීවී tracking විසන්ධි වී ඇත. තත්ත්වය ස්වයංක්‍රීයව යාවත්කාලීන වේ.',
          reasonRequired: 'මිල පිළිබඳ විරෝධතාවයට හේතුව ඇතුළත් කරන්න.'
        },
        how: {
          label: 'සරල ක්‍රියාවලියක්',
          title: 'මෙය ක්‍රියා කරන්නේ කෙසේද?',
          description: 'වාහන සහාය ලබාගැනීම සරල සහ පහසු ක්‍රියාවලියක් විය යුතුය.',
          steps: [
            { title: 'සේවාවන් පිරික්සන්න', description: 'ඔබට අවශ්‍ය වාහන සහාය සේවාවන් පිරික්සන්න.' },
            { title: 'සහාය සොයාගන්න', description: 'ඔබගේ ස්ථානයට ආසන්න සේවා සපයන්නන් සොයන්න.' },
            { title: 'සේවාවක් ඉල්ලන්න', description: 'ගිණුමක් සාදන්නේ නැතිව booking එක යවන්න.' }
          ]
        },
        about: {
          label: 'NEXTGARAGELK ගැන',
          title: 'වාහන සහාය දැන් වඩාත් පහසුවෙන්',
          description:
            'NextGarageLK මඟින් වාහන හිමියන්ට අවශ්‍ය වාහන සහාය සේවාවන් සොයාගැනීමට සහ සේවා සපයන්නන් සමඟ සම්බන්ධ වීමට උපකාරී වේ. Guest කෙනෙකු ලෙස ලියාපදිංචි නොවී සේවා වෙන්කරගන්න.'
        }
      }
    };

    return translations[language] || translations.en;
  }, [language]);

  // =====================================
  // SAVE ACTIVE BOOKING
  // =====================================

  const saveActiveBooking = useCallback((booking) => {
    if (!booking) return;

    activeBookingRef.current = booking;
    setActiveBooking(booking);

    localStorage.setItem(
      ACTIVE_BOOKING_KEY,
      JSON.stringify(booking)
    );
  }, []);

  // =====================================
  // API REQUEST HELPER
  // =====================================

  const guestRequest = useCallback(async (
    endpoint,
    booking,
    options = {}
  ) => {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        'Content-Type': 'application/json',
        'X-Guest-Access-Token': booking.guestAccessToken
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || 'Request failed.');
    }

    return data;
  }, []);

  // =====================================
  // UPDATE BOOKING FROM SERVER RESPONSE
  // =====================================


  const updateBookingFromResponse = useCallback((response) => {
    const current = activeBookingRef.current;

    if (!current) return;

    const booking = getBookingObject(response);

    // Support both new and legacy backend response structures.
    const employeeData =
      booking.assignedEmployee ||
      booking.employee ||
      booking.tracking?.employee ||
      current.assignedEmployee ||
      null;

    const billingData =
      booking.billing ||
      booking.bill ||
      {};

    const finalPriceValue =
      booking.finalPrice ??
      billingData.finalPrice ??
      billingData.total ??
      current.finalPrice ??
      null;

    const updated = {
      ...current,

      bookingId:
        booking._id ||
        booking.id ||
        current.bookingId,

      bookingNumber:
        booking.bookingNumber ||
        current.bookingNumber,

      status:
        booking.status ||
        current.status,

      jobStage:
        booking.jobStage ||
        booking.tracking?.jobStage ||
        current.jobStage,

      providerName:
        booking.providerName ||
        booking.businessName ||
        booking.provider?.businessName ||
        current.providerName,

      providerPhone:
        booking.providerPhone ||
        booking.provider?.phone ||
        current.providerPhone,

      assignedEmployee: employeeData,

      finalPrice: finalPriceValue,

      garageFee:
        booking.garageFee ??
        billingData.garageFee ??
        current.garageFee ??
        null,

      travelFee:
        booking.travelFee ??
        billingData.travelFee ??
        current.travelFee ??
        null,

      subtotal:
        booking.subtotal ??
        billingData.subtotal ??
        current.subtotal ??
        null,

      discount:
        booking.discount ??
        billingData.discount ??
        current.discount ??
        null,

      total:
        booking.total ??
        billingData.total ??
        finalPriceValue ??
        current.total ??
        null,

      paymentMethod:
        booking.paymentMethod ||
        billingData.paymentMethod ||
        current.paymentMethod ||
        '',

      paymentMethodOther:
        booking.paymentMethodOther ||
        billingData.paymentMethodOther ||
        current.paymentMethodOther ||
        '',

      billImageUrl:
        booking.billImageUrl ||
        billingData.billImageUrl ||
        current.billImageUrl ||
        '',

      priceSubmittedAt:
        booking.priceSubmittedAt ||
        billingData.priceSubmittedAt ||
        current.priceSubmittedAt ||
        null,

      serviceStartedAt:
        booking.serviceStartedAt ||
        booking.tracking?.serviceStartedAt ||
        current.serviceStartedAt ||
        null,

      arrivedAt:
        booking.arrivedAt ||
        booking.tracking?.arrivedAt ||
        current.arrivedAt ||
        null,

      serviceFinishedAt:
        booking.serviceFinishedAt ||
        booking.tracking?.serviceFinishedAt ||
        current.serviceFinishedAt ||
        null,

      lastUpdatedAt:
        booking.updatedAt ||
        trackingData?.lastUpdatedAt ||
        current.lastUpdatedAt ||
        new Date().toISOString()
    };

    saveActiveBooking(updated);
  }, [saveActiveBooking]);


  // =====================================
  // GET GUEST BOOKING STATUS
  // =====================================

  const refreshGuestBooking = useCallback(async (showLoader = false) => {
    const current = activeBookingRef.current;

    if (!current?.bookingNumber || !current?.guestAccessToken) {
      return;
    }

    if (showLoader) {
      setBookingRefreshing(true);
    }

    try {
      const query = new URLSearchParams({
        bookingNumber: current.bookingNumber
      });

      const statusResponse = await guestRequest(
        `/customer/guest-bookings/status?${query.toString()}`,
        current
      );

      updateBookingFromResponse(statusResponse);

    } catch (error) {
      console.error('Guest booking refresh error:', error);
      setBookingActionError(error.message || t.tracking.actionError);
    } finally {
      if (showLoader) {
        setBookingRefreshing(false);
      }
    }
  }, [guestRequest, updateBookingFromResponse, t.tracking.actionError]);

  // =====================================
  // RESTORE BOOKING AFTER REFRESH
  // =====================================

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_BOOKING_KEY);

      if (!saved) return;

      const parsed = JSON.parse(saved);

      if (
        parsed?.guestAccessToken &&
        parsed?.bookingNumber
      ) {
        activeBookingRef.current = parsed;
        setActiveBooking(parsed);
      } else if (
        parsed?.guestAccessToken &&
        parsed?.idempotencyKey &&
        parsed?.payload
      ) {
        // Request may have been interrupted during refresh.
        activeBookingRef.current = parsed;
        setActiveBooking(parsed);
      }

    } catch (error) {
      console.error('Unable to restore guest booking:', error);
      localStorage.removeItem(ACTIVE_BOOKING_KEY);
    }
  }, []);

  // =====================================
  // AUTO RESTORE STATUS
  // =====================================

  useEffect(() => {
    if (!activeBooking?.bookingNumber) return;

    refreshGuestBooking();

    const interval = setInterval(() => {
      refreshGuestBooking();
    }, 5000);

    return () => clearInterval(interval);
  }, [activeBooking?.bookingNumber, refreshGuestBooking]);

  // =====================================
  // LOCATION
  // =====================================

  const getLocationName = useCallback(async (latitude, longitude) => {
    try {
      const localityLanguage = language === 'si' ? 'si' : 'en';

      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=${localityLanguage}`
      );

      if (!response.ok) {
        throw new Error('Reverse geocoding failed');
      }

      const data = await response.json();

      const area =
        data.locality ||
        data.city ||
        data.principalSubdivision;

      const district = data.localityInfo?.administrative?.find((item) =>
        /district/i.test(item.description || '')
      )?.name;

      return [...new Set(
        [area, district, data.countryName].filter(Boolean)
      )].join(', ') || null;

    } catch (error) {
      console.error('Reverse geocoding error:', error);
      return null;
    }
  }, [language]);

  const updateDetectedLocation = useCallback(async (position) => {
    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;

    setCoordinates({ latitude, longitude });
    setLocationStatus('finding');

    const locationName = await getLocationName(latitude, longitude);

    if (locationName) {
      setLocation(locationName);
      setLocationStatus('detected');
    } else {
      setLocationStatus('addressError');
    }
  }, [getLocationName]);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationStatus('unsupported');
      return;
    }

    let active = true;

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        if (!active) return;

        const { latitude, longitude } = position.coords;
        const previous = lastGeocodeRef.current;

        const movedEnough =
          !previous ||
          Math.abs(previous.latitude - latitude) > 0.001 ||
          Math.abs(previous.longitude - longitude) > 0.001;

        const timePassed =
          !previous || Date.now() - previous.time > 60000;

        setCoordinates({ latitude, longitude });

        if (!movedEnough && !timePassed) return;

        lastGeocodeRef.current = {
          latitude,
          longitude,
          time: Date.now()
        };

        setLocationStatus('finding');

        const locationName = await getLocationName(latitude, longitude);

        if (!active) return;

        if (locationName) {
          setLocation(locationName);
          setLocationStatus('detected');
        } else {
          setLocationStatus('addressError');
        }
      },
      (error) => {
        if (!active) return;

        setLocationStatus(
          error.code === error.PERMISSION_DENIED
            ? 'denied'
            : 'unavailable'
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 20000
      }
    );

    return () => {
      active = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [getLocationName]);

  const detectLocationAgain = () => {
    if (!navigator.geolocation) {
      setLocationStatus('unsupported');
      return;
    }

    setLocationStatus('loading');

    navigator.geolocation.getCurrentPosition(
      updateDetectedLocation,
      (error) => {
        setLocationStatus(
          error.code === error.PERMISSION_DENIED
            ? 'denied'
            : 'unavailable'
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000
      }
    );
  };
  useEffect(() => {
  return () => {
    if (searchControllerRef.current) {
      searchControllerRef.current.abort();
    }

    if (categorySearchTimerRef.current) {
      clearTimeout(categorySearchTimerRef.current);
    }
  };
}, []);

  
  // =====================================
  // SEARCH NEARBY PROVIDERS
  // =====================================

  const searchNearbyProviders = async (category = selectedService) => {
    if (!coordinates) {
      setSearchMessage(t.hero.enterLocation);
      setLocationStatus('unavailable');
      return;
    }

    const params = new URLSearchParams({
      latitude: String(coordinates.latitude),
      longitude: String(coordinates.longitude),
      maxDistanceKm: '10',
      sort: 'nearest',
      page: '1',
      limit: '10'
    });

    // Backend expects serviceCategory, NOT category.
    if (category && category !== 'all') {
      params.set('serviceCategory', category);
    }

    const requestKey = params.toString();

    // Prevent duplicate simultaneous requests.
    if (activeSearchKeyRef.current === requestKey) {
      return;
    }

    // Cancel the previous frontend request if another
    // search with different filters is started.
    if (searchControllerRef.current) {
      searchControllerRef.current.abort();
    }

    const controller = new AbortController();

    searchControllerRef.current = controller;
    activeSearchKeyRef.current = requestKey;

    setSearchLoading(true);
    setSearchMessage('');
    setHasSearched(true);
    setProviders([]);

    try {
      const response = await fetch(
        `${API_BASE}/customer/providers/nearby?${requestKey}`,
        {
          method: 'GET',
          signal: controller.signal
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || t.hero.searchError);
      }

      const providerList =
        Array.isArray(data) ? data :
        data.providers ||
        data.data?.providers ||
        data.data ||
        [];

      if (controller.signal.aborted) return;

      setProviders(
        Array.isArray(providerList) ? providerList : []
      );

      if (!providerList.length) {
        setSearchMessage(t.hero.noProviders);
      }

      setTimeout(() => {
        document
          .getElementById('guest-provider-results')
          ?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
      }, 100);

    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }

      console.error('Nearby provider search error:', error);

      setSearchMessage(
        error.message || t.hero.searchError
      );

    } finally {
      if (searchControllerRef.current === controller) {
        searchControllerRef.current = null;
        activeSearchKeyRef.current = '';
        setSearchLoading(false);
      }
    }
  };

  // =====================================
  // MANUAL SEARCH
  // =====================================

  const handleSearch = (event) => {
    event.preventDefault();

    if (categorySearchTimerRef.current) {
      clearTimeout(categorySearchTimerRef.current);
      categorySearchTimerRef.current = null;
    }

    searchNearbyProviders(selectedService);
  };

  // =====================================
  // CATEGORY SELECTION
  // =====================================

  const selectCategory = (category) => {
    setSelectedService(category);
    setSearchMessage('');

    if (hasSearched) {
      // Wait briefly before searching so rapid category
      // changes do not send unnecessary requests.
      if (categorySearchTimerRef.current) {
        clearTimeout(categorySearchTimerRef.current);
      }

      categorySearchTimerRef.current = setTimeout(() => {
        categorySearchTimerRef.current = null;
        searchNearbyProviders(category);
      }, 400);
    }
  };

  

  const getMatchingServices = (provider) => {
  const providerServices = getProviderServices(provider);

  if (selectedService === 'all') {
    return providerServices;
  }

  return providerServices.filter((service) => {
    const category = String(
      service.category ||
      service.serviceCategory ||
      ''
    ).toLowerCase();

    const name = getServiceName(service).toLowerCase();

    return (
      category.includes(selectedService.toLowerCase()) ||
      name.includes(selectedService.toLowerCase())
    );
  });
};


  // =====================================
  // BOOKING FORM
  // =====================================

  const openBooking = (provider, service) => {
    if (activeBooking?.bookingNumber) {
      setBookingActionError(
        'You already have an active guest booking in this browser.'
      );
      document.getElementById('guest-active-booking')?.scrollIntoView({
        behavior: 'smooth'
      });
      return;
    }

    setSelectedProvider(provider);
    setSelectedProviderService(service);
    setBookingError('');

    setBookingForm({
      customerName: '',
      customerPhone: '',
      vehicleType: '',
      vehicleNumber: '',
      issueDescription: ''
    });
  };

  const closeBooking = () => {
    if (bookingLoading) return;

    setSelectedProvider(null);
    setSelectedProviderService(null);
    setBookingError('');
  };

  const updateBookingField = (field, value) => {
    setBookingForm((previous) => ({
      ...previous,
      [field]: value
    }));
  };

  // Sri Lankan mobile number: exactly 10 digits, beginning with 0.
  const handleCustomerPhoneChange = (value) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
    updateBookingField('customerPhone', digitsOnly);
  };

  // Keep vehicle registration input uppercase and reject unsupported symbols.
  const handleVehicleNumberChange = (value) => {
    const normalized = value.toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 15);
    updateBookingField('vehicleNumber', normalized);
  };

  const isValidVehicleNumber = (value) => {
    const normalized = value.trim().toUpperCase();
    return (
      normalized.length >= 5 &&
      normalized.length <= 15 &&
      /^[A-Z0-9]+(?:[ -][A-Z0-9]+)*$/.test(normalized) &&
      /[A-Z]/.test(normalized) &&
      /[0-9]/.test(normalized)
    );
  };

  // =====================================
  // SUBMIT GUEST BOOKING
  // =====================================

  const submitGuestBooking = async (event) => {
    event.preventDefault();
    setBookingError('');

    const {
      customerName,
      customerPhone,
      vehicleType,
      vehicleNumber,
      issueDescription
    } = bookingForm;

    if (
      !customerName.trim() ||
      !customerPhone.trim() ||
      !vehicleType.trim() ||
      !issueDescription.trim()
    ) {
      setBookingError(t.booking.required);
      return;
    }

    if (!/^0[0-9]{9}$/.test(customerPhone.trim())) {
      setBookingError(t.booking.invalidPhone);
      return;
    }

    if (vehicleNumber.trim() && !isValidVehicleNumber(vehicleNumber)) {
      setBookingError(
        isSinhala
          ? 'නිවැරදි වාහන අංකයක් ඇතුළත් කරන්න. (උදා: WP ABC-1234)'
          : 'Please enter a valid vehicle number (e.g. WP ABC-1234).'
      );
      return;
    }

    if (!coordinates || !selectedProvider) {
      setBookingError(t.booking.error);
      return;
    }

    setBookingLoading(true);

    try {
      // Generate credentials once and save them BEFORE sending request.
      const guestAccessToken = createSecureToken();
      const idempotencyKey = createIdempotencyKey();

      const payload = {
        providerId: getId(selectedProvider),
        serviceId: getId(selectedProviderService) || undefined,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        vehicleType: vehicleType.trim(),
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        issueDescription: issueDescription.trim(),
        longitude: coordinates.longitude,
        latitude: coordinates.latitude,
        locationAddress: location.trim()
      };

      const pendingBooking = {
        guestAccessToken,
        idempotencyKey,
        payload,
        providerName: getProviderName(selectedProvider),
        serviceName: getServiceName(selectedProviderService),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        status: 'submitting',
        createdAt: new Date().toISOString()
      };

      saveActiveBooking(pendingBooking);

      const response = await fetch(`${API_BASE}/customer/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          'X-Guest-Access-Token': guestAccessToken
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || t.booking.error);
      }

      const result = getBookingObject(data);

      const savedBooking = {
        ...pendingBooking,
        bookingId: result._id || result.id || '',
        bookingNumber: result.bookingNumber || data.bookingNumber,
        guestAccessToken:
          data.guestAccessToken ||
          result.guestAccessToken ||
          guestAccessToken,
        status: result.status || 'pending',
        providerName:
          result.providerName ||
          result.businessName ||
          pendingBooking.providerName,
        assignedEmployee: result.assignedEmployee || null,
        employeeTracking: result.employeeTracking || null,
        finalPrice: result.finalPrice || null,
        garageFee: result.garageFee,
        travelFee: result.travelFee,
        subtotal: result.subtotal,
        discount: result.discount,
        total: result.total
      };

      if (!savedBooking.bookingNumber) {
        throw new Error(
          'Booking was submitted but the server did not return a booking number. Please retry using the saved request.'
        );
      }

      saveActiveBooking(savedBooking);

      setSelectedProvider(null);
      setSelectedProviderService(null);

      setTimeout(() => {
        document.getElementById('guest-active-booking')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }, 200);

    } catch (error) {
      console.error('Guest booking error:', error);
      setBookingError(error.message || t.booking.error);

      // Keep pending booking credentials for safe retry.
    } finally {
      setBookingLoading(false);
    }
  };

  // =====================================
  // RETRY INTERRUPTED REQUEST
  // =====================================

  const retryPendingBooking = async () => {
    const current = activeBookingRef.current;

    if (
      !current?.payload ||
      !current?.guestAccessToken ||
      !current?.idempotencyKey
    ) {
      return;
    }

    setBookingActionLoading(true);
    setBookingActionError('');

    try {
      const response = await fetch(`${API_BASE}/customer/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': current.idempotencyKey,
          'X-Guest-Access-Token': current.guestAccessToken
        },
        body: JSON.stringify(current.payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || t.tracking.actionError);
      }

      const result = getBookingObject(data);

      const updated = {
        ...current,
        bookingId: result._id || result.id || current.bookingId,
        bookingNumber: result.bookingNumber || data.bookingNumber,
        status: result.status || 'pending',
        guestAccessToken:
          data.guestAccessToken ||
          result.guestAccessToken ||
          current.guestAccessToken
      };

      if (!updated.bookingNumber) {
        throw new Error(t.tracking.actionError);
      }

      saveActiveBooking(updated);
      await refreshGuestBooking();

    } catch (error) {
      setBookingActionError(error.message || t.tracking.actionError);
    } finally {
      setBookingActionLoading(false);
    }
  };

  // =====================================
  // CONFIRM FINAL PRICE
  // =====================================

  const confirmFinalPrice = async () => {
    const current = activeBookingRef.current;

    if (!current?.bookingNumber) return;

    if (!window.confirm(t.tracking.confirmMessage)) return;

    setBookingActionLoading(true);
    setBookingActionError('');

    try {
      const response = await guestRequest(
        '/customer/guest-bookings/confirm-price',
        current,
        {
          method: 'PATCH',
          body: JSON.stringify({
            bookingNumber: current.bookingNumber
          })
        }
      );

      updateBookingFromResponse(response);
      await refreshGuestBooking();

      window.alert(t.tracking.confirmSuccess);

    } catch (error) {
      setBookingActionError(
        error.message || t.tracking.actionError
      );
    } finally {
      setBookingActionLoading(false);
    }
  };

  // =====================================
  // DISPUTE FINAL PRICE
  // =====================================

  const disputeFinalPrice = async () => {
    const current = activeBookingRef.current;

    if (!current?.bookingNumber) return;

    if (!disputeReason.trim()) {
      setBookingActionError(t.tracking.reasonRequired);
      return;
    }

    setBookingActionLoading(true);
    setBookingActionError('');

    try {
      const response = await guestRequest(
        '/customer/guest-bookings/dispute-price',
        current,
        {
          method: 'PATCH',
          body: JSON.stringify({
            bookingNumber: current.bookingNumber,
            reason: disputeReason.trim()
          })
        }
      );

      updateBookingFromResponse(response);
      setDisputeReason('');
      await refreshGuestBooking();

      window.alert(t.tracking.disputeSuccess);

    } catch (error) {
      setBookingActionError(
        error.message || t.tracking.actionError
      );
    } finally {
      setBookingActionLoading(false);
    }
  };

  // =====================================
  // CANCEL BOOKING
  // =====================================

  const cancelGuestBooking = async () => {
    const current = activeBookingRef.current;

    if (!current?.bookingNumber) return;

    if (!window.confirm(t.tracking.cancelConfirm)) return;

    setBookingActionLoading(true);
    setBookingActionError('');

    try {
      const response = await guestRequest(
        '/customer/guest-bookings/cancel',
        current,
        {
          method: 'PATCH',
          body: JSON.stringify({
            bookingNumber: current.bookingNumber,
            reason: 'Cancelled by guest'
          })
        }
      );

      updateBookingFromResponse(response);
      await refreshGuestBooking();

      window.alert(t.tracking.cancelSuccess);

    } catch (error) {
      setBookingActionError(
        error.message || t.tracking.actionError
      );
    } finally {
      setBookingActionLoading(false);
    }
  };

  // =====================================
  // REMOVE SAVED BOOKING
  // =====================================

  const clearSavedBooking = () => {
    if (!window.confirm(t.tracking.clearConfirm)) return;

    localStorage.removeItem(ACTIVE_BOOKING_KEY);

    activeBookingRef.current = null;
    setActiveBooking(null);
    setBookingActionError('');
  };

  // =====================================
  // LOGIN
  // =====================================

  const goToLogin = () => {
    localStorage.setItem('nextgarage_role', 'customer');
    navigate('/login?role=customer');
  };

  const locationMessages = {
    loading: t.hero.detecting,
    finding: t.hero.finding,
    detected: t.hero.detected,
    denied: t.hero.denied,
    unavailable: t.hero.unavailable,
    unsupported: t.hero.unsupported,
    addressError: t.hero.addressError
  };

  // =====================================
  // BILL VALUES
  // =====================================


  const currentBooking = activeBooking || {};

  const billing =
    currentBooking.billing ||
    currentBooking.bill ||
    {};

  const garageFee =
    currentBooking.garageFee ??
    billing.garageFee ??
    0;

  const travelFee =
    currentBooking.travelFee ??
    billing.travelFee ??
    0;

  const subtotal =
    currentBooking.subtotal ??
    billing.subtotal ??
    0;

  const discount =
    currentBooking.discount ??
    billing.discount ??
    0;

  const total =
    currentBooking.total ??
    billing.total ??
    currentBooking.finalPrice ??
    billing.finalPrice ??
    0;

  const employee =
    currentBooking.assignedEmployee ||
    currentBooking.employee ||
    {};

  const status = currentBooking.status;

  const isTerminalStatus = [
    'completed',
    'cancelled',
    'rejected'
  ].includes(status);

  // Only display the bill after the provider actually submits it.
  const hasFinalBill = Boolean(
    currentBooking.priceSubmittedAt &&
    [
      'awaiting_price_confirmation',
      'price_disputed',
      'completed'
    ].includes(status)
  );

  const billImageUrl =
    currentBooking.billImageUrl ||
    billing.billImageUrl ||
    '';

  const formatMoney = (value) => {
    return `LKR ${Number(value || 0).toLocaleString('en-LK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  };


  // =====================================
  // UI
  // =====================================

  return (
    <main className="guest-home-page">

      {/* SHARED NAVBAR */}
      {/* GUEST HOME NAVBAR */}
      <header className="guest-navbar" id="home">
        <div className="guest-navbar-container">

          {/* LOGO */}
          <a href="#home" className="guest-navbar-logo">
            <img src={logo} alt="Next Garage LK" />
          </a>

          {/* NAVIGATION */}
          <nav className={`guest-navbar-links ${menuOpen ? 'active' : ''}`}>
            <a href="#home" onClick={() => setMenuOpen(false)}>
              {t.nav.home}
            </a>

            <a href="#services" onClick={() => setMenuOpen(false)}>
              {t.nav.services}
            </a>

            <a href="#how-it-works" onClick={() => setMenuOpen(false)}>
              {t.nav.how}
            </a>

            <a href="#about" onClick={() => setMenuOpen(false)}>
              {t.nav.about}
            </a>

            <a href="#contact" onClick={() => setMenuOpen(false)}>
              {t.nav.contact}
            </a>

           
          </nav>

          {/* RIGHT ACTIONS */}
          <div className="guest-navbar-actions">

            {/* LANGUAGE SWITCH */}
            <button
              type="button"
              className="guest-navbar-language"
              onClick={changeLanguage}
              aria-label={t.nav.changeLanguage || 'Change Language'}
            >
              <Languages size={18} />
              <span>{language === 'en' ? 'සිංහල' : 'English'}</span>
            </button>

            {/* LOGIN BUTTON */}
            <button
              type="button"
              className="guest-navbar-login"
              onClick={goToCustomerLogin}
            >
              <LogIn size={17} />
              {t.nav.login}
            </button>

            {/* MOBILE MENU */}
            <button
              type="button"
              className="guest-navbar-menu"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="guest-hero">
        <div className="guest-hero-container">
          <div className="guest-hero-content">
            <span className="guest-hero-badge">
              <ShieldCheck size={16} />
              {t.hero.badge}
            </span>

            <h1>
              {t.hero.title}
              <span>{t.hero.highlight}</span>
            </h1>

            <p>{t.hero.description}</p>

            <form className="guest-search-form" onSubmit={handleSearch}>
              <div className="guest-search-location">
                <MapPin size={21} />

                <input
                  type="text"
                  placeholder={t.hero.location}
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  aria-label={t.hero.location}
                />
              </div>

              <button type="submit" disabled={searchLoading}>
                {searchLoading
                  ? <LoaderCircle size={19} className="guest-location-spinner" />
                  : <Search size={19} />}
                {t.hero.find}
              </button>
            </form>

            <div className="guest-location-status" role="status">
              {locationStatus === 'loading' || locationStatus === 'finding'
                ? <LoaderCircle size={17} className="guest-location-spinner" />
                : <LocateFixed size={17} />}
              <span>{locationMessages[locationStatus]}</span>
            </div>

            {coordinates && (
              <p className="guest-location-coordinates">
                {t.hero.coordinates}{' '}
                {coordinates.latitude.toFixed(6)}, {coordinates.longitude.toFixed(6)}
              </p>
            )}

            {['denied', 'unavailable', 'unsupported', 'addressError'].includes(
              locationStatus
            ) && (
                <button
                  type="button"
                  className="guest-detect-location-button"
                  onClick={detectLocationAgain}
                >
                  <LocateFixed size={17} />
                  {t.hero.retry}
                </button>
              )}

            <p className="guest-manual-location-note">{t.hero.manual}</p>

            {searchMessage && (
              <p className="guest-search-message" role="status">
                {searchMessage}
              </p>
            )}

            <div className="guest-hero-features">
              <span><ShieldCheck size={17} />{t.hero.easy}</span>
              <span><Clock3 size={17} />{t.hero.convenient}</span>
            </div>
          </div>

          <div className="guest-hero-visual">
            <div className="guest-hero-image-wrapper">
              <img
                src={heroImage}
                alt="Vehicle mechanic providing roadside assistance"
              />
              <div className="guest-image-overlay" />

              <div className="guest-image-caption">
                <div className="guest-caption-icon">
                  <Wrench size={22} />
                </div>
                <div>
                  <strong>{t.hero.imageTitle}</strong>
                  <span>{t.hero.imageSubtitle}</span>
                </div>
              </div>
            </div>

            <div className="guest-floating-star">
              <Star size={19} fill="currentColor" />
              <span>{t.hero.trusted}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVE GUEST BOOKING */}
      {activeBooking && (
        <section
          className="guest-active-booking-section"
          id="guest-active-booking"
        >
          <div className="guest-section-heading">
            <span>{t.tracking.title}</span>
            <h2>{t.tracking.subtitle}</h2>
          </div>

          <div className="guest-active-booking-card">

            {/* BOOKING HEADER */}
            <div className="guest-tracking-header">
              <div>
                <span>{t.tracking.bookingNumber}</span>
                <h2>{activeBooking.bookingNumber || 'Request not completed'}</h2>
              </div>

              {activeBooking.bookingNumber && (
                <button
                  type="button"
                  onClick={() => refreshGuestBooking(true)}
                  disabled={bookingRefreshing}
                  className="guest-refresh-booking"
                >
                  {bookingRefreshing
                    ? <LoaderCircle size={17} className="guest-location-spinner" />
                    : <RefreshCw size={17} />}
                  {bookingRefreshing
                    ? t.tracking.refreshing
                    : t.tracking.refresh}
                </button>
              )}
            </div>

            {/* PENDING REQUEST NOT YET CONFIRMED */}
            {!activeBooking.bookingNumber && (
              <div className="guest-pending-request">
                <AlertCircle size={24} />
                <div>
                  <strong>{t.tracking.restore}</strong>
                  <p>
                    Your request may have been interrupted. Retry using the
                    saved request credentials. The same idempotency key is reused.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={retryPendingBooking}
                  disabled={bookingActionLoading}
                >
                  {bookingActionLoading
                    ? <LoaderCircle size={17} className="guest-location-spinner" />
                    : <RefreshCw size={17} />}
                  {t.tracking.retry}
                </button>
              </div>
            )}

            {activeBooking.bookingNumber && (
              <>
                {/* BOOKING DETAILS */}
                <div className="guest-tracking-details-grid">
                  <div>
                    <span>{t.tracking.provider}</span>
                    <strong>{activeBooking.providerName || 'Service Provider'}</strong>
                  </div>

                  <div>
                    <span>{t.tracking.status}</span>
                    <strong className={`guest-status-badge ${status || 'pending'}`}>
                      {getStatusLabel(status)}
                    </strong>
                  </div>

                  <div>
                    <span>{t.tracking.lastUpdated}</span>
                    <strong>
                      {currentBooking.lastUpdatedAt
                        ? new Date(currentBooking.lastUpdatedAt).toLocaleString()
                        : '—'}
                    </strong>
                  </div>
                </div>

                {/* STATUS MESSAGES */}
                <div className="guest-booking-status-message">
                  {status === 'pending' && (
                    <>
                      <Clock3 size={21} />
                      <span>{t.tracking.pending}</span>
                    </>
                  )}

                  {status === 'accepted' && (
                    <>
                      <CheckCircle2 size={21} />
                      <span>{t.tracking.accepted}</span>
                    </>
                  )}

                  {status === 'rejected' && (
                    <>
                      <AlertCircle size={21} />
                      <span>{t.tracking.rejected}</span>
                    </>
                  )}

                  {status === 'cancelled' && (
                    <>
                      <Ban size={21} />
                      <span>{t.tracking.cancelled}</span>
                    </>
                  )}

                  {status === 'completed' && (
                    <>
                      <CheckCircle2 size={21} />
                      <span>{t.tracking.completed}</span>
                    </>
                  )}

                  {status === 'price_disputed' && (
                    <>
                      <MessageSquareWarning size={21} />
                      <span>{t.tracking.priceDisputed}</span>
                    </>
                  )}
                </div>

                {/* EMPLOYEE DETAILS */}
                {['accepted', 'in_progress', 'awaiting_price_confirmation', 'price_disputed', 'completed'].includes(status) && (
                  <div className="guest-employee-card">
                    <div className="guest-employee-heading">
                      <User size={22} />
                      <h3>{t.tracking.employee}</h3>
                    </div>

                    {employee.name || employee.employeeName ? (
                      <div className="guest-employee-details">
                        <div>
                          <span>{t.tracking.employeeName}</span>
                          <strong>
                            {employee.name || employee.employeeName}
                          </strong>
                        </div>

                        {(employee.contactNumber || employee.phone || employee.employeeContactNumber) && (
                          <div>
                            <span>{t.tracking.employeePhone}</span>
                            <strong>
                              <Phone size={15} />
                              {employee.contactNumber ||
                                employee.phone ||
                                employee.employeeContactNumber}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p>{t.tracking.noEmployee}</p>
                    )}
                  </div>
                )}

                {/* SERVICE STAGE */}

                {/* SERVICE STAGE */}
                {[
                  'accepted',
                  'in_progress',
                  'awaiting_price_confirmation',
                  'price_disputed',
                  'completed'
                ].includes(status) && (
                    <div className="guest-service-stage">
                      <h3>
                        <ClipboardCheck size={20} />
                        {t.tracking.stage}
                      </h3>

                      <div className="guest-stage-list">

                        <div className={
                          ['travelling', 'arrived', 'working', 'finished'].includes(
                            currentBooking.jobStage
                          ) ? 'active' : ''
                        }>
                          <Navigation size={18} />
                          <span>{t.tracking.travelling}</span>
                        </div>

                        <div className={
                          ['working', 'finished'].includes(
                            currentBooking.jobStage
                          ) ? 'active' : ''
                        }>
                          <Wrench size={18} />
                          <span>{t.tracking.working}</span>
                        </div>

                        <div className={
                          currentBooking.jobStage === 'finished' ||
                            status === 'awaiting_price_confirmation' ||
                            status === 'price_disputed' ||
                            status === 'completed'
                            ? 'active' : ''
                        }>
                          <CheckCircle2 size={18} />
                          <span>{t.tracking.finished}</span>
                        </div>

                      </div>
                    </div>
                  )}


                {/* FINAL BILL */}
                {hasFinalBill && (
                  <div className="guest-final-bill">
                    <div className="guest-final-bill-heading">
                      <Receipt size={23} />
                      <h3>{t.tracking.billTitle}</h3>
                    </div>

                    <div className="guest-bill-row">
                      <span>{t.tracking.garageFee}</span>
                      <strong>{formatMoney(garageFee)}</strong>
                    </div>

                    <div className="guest-bill-row">
                      <span>{t.tracking.travelFee}</span>
                      <strong>{formatMoney(travelFee)}</strong>
                    </div>

                    <div className="guest-bill-row">
                      <span>{t.tracking.subtotal}</span>
                      <strong>{formatMoney(subtotal)}</strong>
                    </div>

                    <div className="guest-bill-row">
                      <span>{t.tracking.discount}</span>
                      <strong>- {formatMoney(discount)}</strong>
                    </div>

                    <div className="guest-bill-total">
                      <span>{t.tracking.total}</span>
                      <strong>{formatMoney(total)}</strong>
                    </div>

                    {currentBooking.paymentMethod && (
                      <div className="guest-bill-payment-method">
                        <span>{t.tracking.paymentMethod}</span>
                        <strong>{currentBooking.paymentMethod}</strong>
                      </div>
                    )}

                    {billImageUrl && (
                      <a
                        href={
                          billImageUrl.startsWith('http')
                            ? billImageUrl
                            : `${SOCKET_BASE}${billImageUrl}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="guest-receipt-link"
                      >
                        <Receipt size={17} />
                        {t.tracking.receipt}
                      </a>
                    )}

                    {status === 'awaiting_price_confirmation' && (
                      <div className="guest-bill-actions">
                        <button
                          type="button"
                          className="guest-confirm-price-button"
                          onClick={confirmFinalPrice}
                          disabled={bookingActionLoading}
                        >
                          {bookingActionLoading
                            ? <LoaderCircle size={17} className="guest-location-spinner" />
                            : <CheckCircle2 size={17} />}
                          {t.tracking.confirmPrice}
                        </button>

                        <div className="guest-dispute-box">
                          <textarea
                            value={disputeReason}
                            onChange={(event) => setDisputeReason(event.target.value)}
                            placeholder={t.tracking.disputePlaceholder}
                            rows={3}
                            maxLength={500}
                          />

                          <button
                            type="button"
                            onClick={disputeFinalPrice}
                            disabled={bookingActionLoading}
                          >
                            <MessageSquareWarning size={17} />
                            {t.tracking.disputePrice}
                          </button>
                        </div>
                      </div>
                    )}

                    {status === 'price_disputed' && (
                      <p className="guest-price-disputed-message">
                        <AlertCircle size={18} />
                        {t.tracking.priceDisputed}
                      </p>
                    )}
                  </div>
                )}

                {!hasFinalBill && status === 'in_progress' && currentBooking.jobStage === 'finished' && (
                  <div className="guest-no-bill-message">
                    <Receipt size={21} />
                    <p>{t.tracking.noBill}</p>
                  </div>
                )}

                {/* BOOKING ACTIONS */}
                <div className="guest-tracking-actions">
                  {!isTerminalStatus && status !== 'awaiting_price_confirmation' && status !== 'price_disputed' && (
                    <button
                      type="button"
                      className="guest-cancel-booking-button"
                      onClick={cancelGuestBooking}
                      disabled={bookingActionLoading}
                    >
                      <X size={17} />
                      {t.tracking.cancelBooking}
                    </button>
                  )}

                  {isTerminalStatus && (
                    <button
                      type="button"
                      className="guest-clear-booking-button"
                      onClick={clearSavedBooking}
                    >
                      <X size={17} />
                      {t.tracking.clear}
                    </button>
                  )}
                </div>
              </>
            )}

            {bookingActionError && (
              <div className="guest-booking-error" role="alert">
                <AlertCircle size={18} />
                {bookingActionError}
              </div>
            )}
          </div>
        </section>
      )}

      {/* SERVICE CATEGORIES */}
      <section className="guest-services-section" id="services">
        <div className="guest-section-heading">
          <span>{t.services.label}</span>
          <h2>{t.services.title}</h2>
          <p>{t.services.description}</p>
        </div>

        <div className="guest-service-filters">
          <button
            type="button"
            className={selectedService === 'all' ? 'active' : ''}
            onClick={() => selectCategory('all')}
          >
            {t.services.all}
          </button>

          {SERVICE_CATEGORIES.map((service) => (
            <button
              type="button"
              key={service.id}
              className={selectedService === service.id ? 'active' : ''}
              onClick={() => selectCategory(service.id)}
            >
              {t.services.items[service.id].title}
            </button>
          ))}
        </div>

        <div className="guest-services-grid">
          {SERVICE_CATEGORIES
            .filter((service) =>
              selectedService === 'all' || selectedService === service.id
            )
            .map((service) => {
              const Icon = service.icon;
              const serviceText = t.services.items[service.id];

              return (
                <article className="guest-service-card" key={service.id}>
                  <div className="guest-service-icon">
                    <Icon size={30} />
                  </div>

                  <h3>{serviceText.title}</h3>
                  <p>{serviceText.description}</p>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedService(service.id);
                      searchNearbyProviders(service.id);
                    }}
                  >
                    {t.services.explore}
                    <ArrowRight size={17} />
                  </button>
                </article>
              );
            })}
        </div>
      </section>

      {/* PROVIDER RESULTS */}
      <section
        className="guest-provider-results-section"
        id="guest-provider-results"
      >
        {hasSearched && (
          <>
            <div className="guest-section-heading">
              <span>{t.results.title}</span>
              <h2>{t.results.description}</h2>
              <p>{t.hero.radius}</p>
              <p>{providers.length} {t.results.count}</p>
            </div>

            <div className="guest-provider-results-grid">
              {providers.map((provider) => {
                const providerId = getId(provider);
                const matchingServices = getMatchingServices(provider);

                return (
                  <article className="guest-provider-card" key={providerId}>
                    <div className="guest-provider-card-heading">
                      <div className="guest-provider-icon">
                        <Building2 size={27} />
                      </div>

                      <div>
                        <h3>{getProviderName(provider)}</h3>
                        <p>
                          {provider.businessAddress ||
                            provider.address ||
                            provider.locationAddress ||
                            t.results.garage}
                        </p>
                      </div>
                    </div>

                    <div className="guest-provider-meta">
                      {provider.distanceKm != null && (
                        <span>
                          <Navigation size={15} />
                          {Number(provider.distanceKm).toFixed(1)} km
                        </span>
                      )}

                      {provider.rating != null && (
                        <span>
                          <Star size={15} fill="currentColor" />
                          {Number(provider.rating).toFixed(1)}
                        </span>
                      )}

                      <span>
                        <CheckCircle2 size={15} />
                        {t.results.available}
                      </span>
                    </div>

                    <div className="guest-provider-services">
                      <h4>{t.results.service}</h4>

                      {matchingServices.length > 0 ? (
                        matchingServices.map((service) => (
                          <div
                            className="guest-provider-service-row"
                            key={getId(service) || getServiceName(service)}
                          >
                            <div>
                              <strong>{getServiceName(service)}</strong>
                              {service.description && (
                                <p>{service.description}</p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => openBooking(provider, service)}
                            >
                              {t.results.book}
                              <ArrowRight size={15} />
                            </button>
                          </div>
                        ))
                      ) : (
                        <p>{t.results.noServices}</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {providers.length === 0 && !searchLoading && (
              <div className="guest-no-providers">
                <AlertCircle size={30} />
                <p>{searchMessage || t.results.noResults}</p>

                <button
                  type="button"
                  onClick={() => searchNearbyProviders(selectedService)}
                >
                  <RefreshCw size={16} />
                  {t.results.searchAgain}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* HOW IT WORKS */}
      <section className="guest-how-section" id="how-it-works">
        <div className="guest-section-heading">
          <span>{t.how.label}</span>
          <h2>{t.how.title}</h2>
          <p>{t.how.description}</p>
        </div>

        <div className="guest-steps-grid">
          {[Search, MapPin, Wrench].map((Icon, index) => (
            <div className="guest-step-card" key={index}>
              <span className="guest-step-number">0{index + 1}</span>
              <div className="guest-step-icon"><Icon size={27} /></div>
              <h3>{t.how.steps[index].title}</h3>
              <p>{t.how.steps[index].description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT */}
      <section className="guest-about-section" id="about">
        <div className="guest-about-content">
          <div className="guest-about-icon">
            <Settings size={34} />
          </div>

          <div>
            <span>{t.about.label}</span>
            <h2>{t.about.title}</h2>
            <p>{t.about.description}</p>
          </div>
        </div>
      </section>

      {/* SHARED FOOTER */}
      <div id="contact">
        <Footer />
      </div>

      {/* GUEST BOOKING MODAL */}
      {selectedProvider && selectedProviderService && (
        <div
          className="guest-booking-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeBooking();
          }}
        >
          <div className="guest-booking-modal" role="dialog" aria-modal="true">
            <div className="guest-booking-modal-header">
              <div>
                <span>{t.booking.title}</span>
                <h2>{getProviderName(selectedProvider)}</h2>
                <p>{getServiceName(selectedProviderService)}</p>
              </div>

              <button
                type="button"
                onClick={closeBooking}
                disabled={bookingLoading}
                aria-label="Close booking form"
              >
                <X size={22} />
              </button>
            </div>

            <p className="guest-booking-subtitle">{t.booking.subtitle}</p>

            <form onSubmit={submitGuestBooking}>
              <label>
                {t.booking.name} *
                <input
                  type="text"
                  value={bookingForm.customerName}
                  onChange={(event) =>
                    updateBookingField('customerName', event.target.value)
                  }
                  placeholder={t.booking.namePlaceholder}
                  maxLength={100}
                  required
                />
              </label>

              <label>
                {t.booking.phone} *
                <input
                  type="tel"
                  value={bookingForm.customerPhone}
                  onChange={(event) =>
                    handleCustomerPhoneChange(event.target.value)
                  }
                  placeholder={t.booking.phonePlaceholder}
                  inputMode="numeric"
                  pattern="0[0-9]{9}"
                  title={isSinhala ? 'ඉලක්කම් 10ක් ඇතුළත් කරන්න (0 සමඟ)' : 'Enter exactly 10 digits, starting with 0'}
                  maxLength={10}
                  required
                />
                <small className="guest-field-hint">
                  {isSinhala ? 'ඉලක්කම් 10ක් පමණි (උදා: 0712345678)' : 'Exactly 10 digits (e.g. 0712345678)'}
                </small>
              </label>

              <label>
                {t.booking.vehicleType} *
                <input
                  type="text"
                  value={bookingForm.vehicleType}
                  onChange={(event) =>
                    updateBookingField('vehicleType', event.target.value)
                  }
                  placeholder={t.booking.vehiclePlaceholder}
                  maxLength={50}
                  required
                />
              </label>

              <label>
                {t.booking.vehicleNumber}
                <input
                  type="text"
                  value={bookingForm.vehicleNumber}
                  onChange={(event) =>
                    handleVehicleNumberChange(event.target.value)
                  }
                  placeholder={t.booking.numberPlaceholder}
                  maxLength={15}
                  style={{ textTransform: 'uppercase' }}
                />
              </label>

              <label>
                {t.booking.issue} *
                <textarea
                  value={bookingForm.issueDescription}
                  onChange={(event) =>
                    updateBookingField('issueDescription', event.target.value)
                  }
                  placeholder={t.booking.issuePlaceholder}
                  rows={4}
                  maxLength={1000}
                  required
                />
              </label>

              {bookingError && (
                <div className="guest-booking-error" role="alert">
                  <AlertCircle size={17} />
                  {bookingError}
                </div>
              )}

              <div className="guest-booking-actions">
                <button
                  type="button"
                  onClick={closeBooking}
                  disabled={bookingLoading}
                >
                  {t.booking.cancel}
                </button>

                <button type="submit" disabled={bookingLoading}>
                  {bookingLoading
                    ? <LoaderCircle size={17} className="guest-location-spinner" />
                    : <ClipboardCheck size={17} />}
                  {bookingLoading ? t.booking.submitting : t.booking.submit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </main>
  );
}

export default GuestHome;
