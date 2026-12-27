
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

import {
  Building2,
  MapPin,
  Navigation,
  FileText,
  ImagePlus,
  Upload,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  ArrowLeft,
  CarFront,
  X,
  LocateFixed,
  MapPinned
} from 'lucide-react';

import './ProviderBusinessDetails.css';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const translations = {
  en: {
    title: 'Complete Your Business Profile',
    subtitle: 'Tell us about your garage and upload the required documents for verification.',
    back: 'Back to Login',
    businessSection: 'Business Information',
    businessName: 'Business / Garage Name',
    businessNamePlaceholder: 'Enter your business name',
    address: 'Business Address',
    addressPlaceholder: 'Enter your complete business address',
    description: 'Business Description',
    descriptionPlaceholder: 'Describe your garage and the services you provide...',
    vehicleTypes: 'Vehicle Types You Service',
    vehicleHint: 'Select all vehicle types your garage can service.',
    locationSection: 'Business Location',
    locationDescription: 'Detect your garage location automatically or enter the coordinates manually.',
    detectLocation: 'Detect My Location',
    detecting: 'Detecting location...',
    latitude: 'Latitude',
    longitude: 'Longitude',
    latitudePlaceholder: 'Example: 6.9271',
    longitudePlaceholder: 'Example: 79.8612',
    locationSuccess: 'GPS location detected. You can edit these coordinates if needed.',
    locationError: 'Unable to detect your location. Please allow location access or enter coordinates manually.',
    coordinateHint: 'You can edit both values manually after GPS detection.',
    documentSection: 'Required Documents',
    nicFront: 'NIC Front Image',
    nicBack: 'NIC Back Image',
    businessDocument: 'Business Registration Document',
    garageImages: 'Garage Photos',
    nicHint: 'Upload a clear image of the front / back of your NIC.',
    documentHint: 'Upload your business registration document (PDF, JPG or PNG).',
    garageHint: 'Upload 1–3 clear photos of your garage. JPG or PNG only.',
    chooseFile: 'Choose File',
    chooseImages: 'Choose Photos',
    noFile: 'No file selected',
    selected: 'Selected',
    submit: 'Submit for Verification',
    submitting: 'Submitting details...',
    security: 'Your documents will be submitted for admin verification.',
    required: 'Please complete all required fields and upload all required documents.',
    invalidFiles: 'Please select valid files in the required formats. Maximum file size is 5MB.',
    tooManyImages: 'You can upload a maximum of 3 garage photos.',
    locationRequired: 'Please enter valid business GPS coordinates.',
    success: 'Your business details have been submitted successfully. Please wait for admin verification.',
    failed: 'Failed to submit business details. Please try again.',
    unauthorized: 'Your login session has expired. Please sign in again.',
    blocked: 'Your account is blocked or suspended. Please contact admin.',
    vehicleTypesList: [
      'Motorcycle',
      'Three Wheeler',
      'Car',
      'Van',
      'SUV / Jeep',
      'Pickup',
      'Lorry / Truck',
      'Bus'
    ],
    successTitle: 'Submission Successful!',
    viewStatus: 'View Verification Status',
    logout: 'Return to Login'
  },

  si: {
    title: 'ඔබගේ ව්‍යාපාරික තොරතුරු සම්පූර්ණ කරන්න',
    subtitle: 'ඔබගේ ගරාජය පිළිබඳ තොරතුරු සහ අවශ්‍ය ලේඛන පරීක්ෂාව සඳහා ලබා දෙන්න.',
    back: 'පිවිසුමට ආපසු',
    businessSection: 'ව්‍යාපාරික තොරතුරු',
    businessName: 'ව්‍යාපාරයේ / ගරාජයේ නම',
    businessNamePlaceholder: 'ඔබගේ ව්‍යාපාරයේ නම ඇතුළත් කරන්න',
    address: 'ව්‍යාපාරික ලිපිනය',
    addressPlaceholder: 'සම්පූර්ණ ව්‍යාපාරික ලිපිනය ඇතුළත් කරන්න',
    description: 'ව්‍යාපාරය පිළිබඳ විස්තරය',
    descriptionPlaceholder: 'ඔබගේ ගරාජය සහ සේවාවන් පිළිබඳ විස්තර කරන්න...',
    vehicleTypes: 'ඔබ සේවා සපයන වාහන වර්ග',
    vehicleHint: 'ඔබගේ ගරාජයෙන් සේවා සපයන සියලුම වාහන වර්ග තෝරන්න.',
    locationSection: 'ව්‍යාපාරික ස්ථානය',
    locationDescription: 'GPS මගින් ස්ථානය ලබාගන්න. නැතිනම් Coordinates අතින් ඇතුළත් කරන්න.',
    detectLocation: 'මගේ ස්ථානය ලබාගන්න',
    detecting: 'ස්ථානය ලබාගනිමින්...',
    latitude: 'අක්ෂාංශය (Latitude)',
    longitude: 'දේශාංශය (Longitude)',
    latitudePlaceholder: 'උදා: 6.9271',
    longitudePlaceholder: 'උදා: 79.8612',
    locationSuccess: 'GPS ස්ථානය ලබාගන්නා ලදී. අවශ්‍ය නම් අගයන් වෙනස් කළ හැක.',
    locationError: 'ස්ථානය ලබාගත නොහැකියි. Location permission ලබාදෙන්න. නැතිනම් Coordinates අතින් ඇතුළත් කරන්න.',
    coordinateHint: 'GPS මගින් ලබාගත් අගයන් දෙකම ඔබට අතින් වෙනස් කළ හැක.',
    documentSection: 'අවශ්‍ය ලේඛන',
    nicFront: 'ජාතික හැඳුනුම්පතේ ඉදිරිපස',
    nicBack: 'ජාතික හැඳුනුම්පතේ පිටුපස',
    businessDocument: 'ව්‍යාපාර ලියාපදිංචි කිරීමේ ලේඛනය',
    garageImages: 'ගරාජයේ ඡායාරූප',
    nicHint: 'ඔබගේ NIC එකේ ඉදිරිපස / පිටුපස පැහැදිලි ඡායාරූපයක් upload කරන්න.',
    documentHint: 'ව්‍යාපාර ලියාපදිංචි කිරීමේ ලේඛනය PDF, JPG හෝ PNG ලෙස upload කරන්න.',
    garageHint: 'ගරාජයේ පැහැදිලි ඡායාරූප 1–3ක් upload කරන්න. JPG හෝ PNG පමණි.',
    chooseFile: 'ගොනුව තෝරන්න',
    chooseImages: 'ඡායාරූප තෝරන්න',
    noFile: 'ගොනුවක් තෝරා නැත',
    selected: 'තෝරාගත් ගොනුව',
    submit: 'පරීක්ෂාව සඳහා යොමු කරන්න',
    submitting: 'තොරතුරු යොමු කරමින්...',
    security: 'ඔබගේ ලේඛන Admin පරීක්ෂාව සඳහා යොමු කරනු ලැබේ.',
    required: 'කරුණාකර සියලුම අත්‍යවශ්‍ය තොරතුරු සහ ලේඛන ලබා දෙන්න.',
    invalidFiles: 'කරුණාකර නිවැරදි ගොනු ආකෘති තෝරන්න. උපරිම ගොනු ප්‍රමාණය 5MB වේ.',
    tooManyImages: 'ගරාජයේ ඡායාරූප උපරිම 3ක් පමණක් තෝරාගත හැක.',
    locationRequired: 'කරුණාකර නිවැරදි GPS Coordinates ඇතුළත් කරන්න.',
    success: 'ඔබගේ ව්‍යාපාරික තොරතුරු සාර්ථකව යොමු කරන ලදී. Admin පරීක්ෂාව සඳහා රැඳී සිටින්න.',
    failed: 'ව්‍යාපාරික තොරතුරු යොමු කිරීම අසාර්ථකයි. නැවත උත්සාහ කරන්න.',
    unauthorized: 'ඔබගේ login session එක කල් ඉකුත් වී ඇත. නැවත පිවිසෙන්න.',
    blocked: 'ඔබගේ ගිණුම අවහිර කර හෝ අත්හිටුවා ඇත. Admin අමතන්න.',
    vehicleTypesList: [
      'යතුරුපැදි',
      'ත්‍රිරෝද රථ',
      'මෝටර් රථ',
      'වෑන්',
      'SUV / ජීප්',
      'Pickup',
      'ලොරි / ට්‍රක්',
      'බස්'
    ],
    successTitle: 'සාර්ථකව යොමු කරන ලදී!',
    viewStatus: 'Verification Status බලන්න',
    logout: 'පිවිසුමට ආපසු'
  }
};

const vehicleValues = [
  'Motorcycle',
  'Three Wheeler',
  'Car',
  'Van',
  'SUV / Jeep',
  'Pickup',
  'Lorry / Truck',
  'Bus'
];

function getAuthData() {
  const token =
    localStorage.getItem('nextgarage_token') ||
    sessionStorage.getItem('nextgarage_token');

  const role =
    localStorage.getItem('nextgarage_role') ||
    sessionStorage.getItem('nextgarage_role');

  return { token, role };
}

function ProviderBusinessDetails() {
  const navigate = useNavigate();

  const language =
    localStorage.getItem('nextgarage_language') || 'en';

  const t = translations[language] || translations.en;

  const [formData, setFormData] = useState({
    businessName: '',
    businessAddress: '',
    businessDescription: '',
    latitude: '',
    longitude: ''
  });

  const [vehicleTypes, setVehicleTypes] = useState([]);

  const [nicFront, setNicFront] = useState(null);
  const [nicBack, setNicBack] = useState(null);
  const [businessDocument, setBusinessDocument] = useState(null);
  const [garageImages, setGarageImages] = useState([]);

  const [detecting, setDetecting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [locationDetected, setLocationDetected] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));

    setError('');
    setSuccess('');
  };

  const handleCoordinateChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));

    setLocationDetected(false);
    setLocationMessage('');
    setError('');
  };

  const handleVehicleChange = (value) => {
    setVehicleTypes((previous) =>
      previous.includes(value)
        ? previous.filter((item) => item !== value)
        : [...previous, value]
    );
  };

  const detectLocation = () => {
    setError('');
    setLocationMessage('');

    if (!navigator.geolocation) {
      setLocationMessage(t.locationError);
      setLocationDetected(false);
      return;
    }

    setDetecting(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData((previous) => ({
          ...previous,
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude)
        }));

        setLocationDetected(true);
        setLocationMessage(t.locationSuccess);
        setDetecting(false);
      },
      () => {
        setLocationDetected(false);
        setLocationMessage(t.locationError);
        setDetecting(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  const validateImage = (file) =>
    Boolean(
      file &&
      ['image/jpeg', 'image/png'].includes(file.type) &&
      file.size <= 5 * 1024 * 1024
    );

  const validateDocument = (file) =>
    Boolean(
      file &&
      ['image/jpeg', 'image/png', 'application/pdf'].includes(file.type) &&
      file.size <= 5 * 1024 * 1024
    );

  const handleSingleFile = (e, setter, validator) => {
    const file = e.target.files?.[0] || null;

    if (file && !validator(file)) {
      setter(null);
      setError(t.invalidFiles);
      e.target.value = '';
      return;
    }

    setter(file);
    setError('');
  };

  const handleGarageImages = (e) => {
    const files = Array.from(e.target.files || []);

    if (files.length > 3) {
      setError(t.tooManyImages);
      setGarageImages([]);
      e.target.value = '';
      return;
    }

    if (!files.every(validateImage)) {
      setError(t.invalidFiles);
      setGarageImages([]);
      e.target.value = '';
      return;
    }

    setGarageImages(files);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting || success) return;

    setError('');

    const { token, role } = getAuthData();

    if (!token || role !== 'provider') {
      setError(t.unauthorized);
      return;
    }

    if (
      !formData.businessName.trim() ||
      !formData.businessAddress.trim() ||
      !formData.latitude.trim() ||
      !formData.longitude.trim() ||
      !nicFront ||
      !nicBack ||
      !businessDocument ||
      garageImages.length < 1
    ) {
      setError(t.required);
      return;
    }

    if (
      !validateImage(nicFront) ||
      !validateImage(nicBack) ||
      !validateDocument(businessDocument) ||
      !garageImages.every(validateImage)
    ) {
      setError(t.invalidFiles);
      return;
    }

    const latitude = Number(formData.latitude);
    const longitude = Number(formData.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setError(t.locationRequired);
      return;
    }

    try {
      setSubmitting(true);

      const data = new FormData();

      data.append('businessName', formData.businessName.trim());
      data.append('businessAddress', formData.businessAddress.trim());
      data.append('businessDescription', formData.businessDescription.trim());
      data.append('latitude', String(latitude));
      data.append('longitude', String(longitude));
      data.append('vehicleTypes', JSON.stringify(vehicleTypes));

      data.append('nicFront', nicFront);
      data.append('nicBack', nicBack);
      data.append('businessDocument', businessDocument);

      garageImages.forEach((file) => {
        data.append('garageImages', file);
      });

      const response = await axios.post(
        `${API_URL}/provider/business-details`,
        data,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!response.data?.success) {
        setError(response.data?.message || t.failed);
        return;
      }

      setSuccess(response.data.message || t.success);
    } catch (err) {
      const status = err.response?.status;

      if (status === 401) {
        setError(t.unauthorized);
      } else if (status === 403) {
        setError(err.response?.data?.message || t.blocked);
      } else {
        setError(err.response?.data?.message || t.failed);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = () => {
    navigate('/login?role=provider', { replace: true });
  };

  return (
    <main className="provider-details-page">
      <div className="provider-details-container">

        <button
          type="button"
          className="provider-back-button"
          onClick={goToLogin}
        >
          <ArrowLeft size={18} />
          {t.back}
        </button>

        <header className="provider-details-header">
          <div className="provider-header-icon">
            <Building2 size={30} />
          </div>

          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>

          <div className="provider-header-progress">
            <span />
            <span />
            <span />
          </div>
        </header>

        {success ? (
          <section className="provider-submission-success">
            <div className="provider-success-icon">
              <CheckCircle2 size={48} />
            </div>

            <h2>{t.successTitle}</h2>
            <p>{success}</p>

            <button
              type="button"
              onClick={() => navigate('/provider-verification-pending')}
              className="provider-submit-button"
            >
              {t.viewStatus}
            </button>
          </section>
        ) : (
          <form
            className="provider-details-form"
            onSubmit={handleSubmit}
          >

            {/* BUSINESS INFORMATION */}
            <section className="provider-form-section">
              <div className="provider-section-heading">
                <Building2 size={21} />
                <div>
                  <h2>{t.businessSection}</h2>
                  <p>01 / Business profile</p>
                </div>
              </div>

              <div className="provider-form-group">
                <label htmlFor="businessName">
                  {t.businessName} <span>*</span>
                </label>

                <input
                  id="businessName"
                  name="businessName"
                  type="text"
                  maxLength={150}
                  placeholder={t.businessNamePlaceholder}
                  value={formData.businessName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="provider-form-group">
                <label htmlFor="businessAddress">
                  {t.address} <span>*</span>
                </label>

                <input
                  id="businessAddress"
                  name="businessAddress"
                  type="text"
                  maxLength={250}
                  placeholder={t.addressPlaceholder}
                  value={formData.businessAddress}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="provider-form-group">
                <label htmlFor="businessDescription">
                  {t.description}
                </label>

                <textarea
                  id="businessDescription"
                  name="businessDescription"
                  maxLength={1000}
                  rows={4}
                  placeholder={t.descriptionPlaceholder}
                  value={formData.businessDescription}
                  onChange={handleChange}
                />
              </div>

              <div className="provider-form-group">
                <label>{t.vehicleTypes}</label>
                <p className="provider-field-hint">{t.vehicleHint}</p>

                <div className="provider-vehicle-grid">
                  {vehicleValues.map((value, index) => (
                    <label
                      key={value}
                      className={`provider-vehicle-option ${
                        vehicleTypes.includes(value) ? 'selected' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={vehicleTypes.includes(value)}
                        onChange={() => handleVehicleChange(value)}
                      />

                      <CarFront size={18} />
                      <span>{t.vehicleTypesList[index]}</span>

                      {vehicleTypes.includes(value) && (
                        <CheckCircle2 className="vehicle-check-icon" size={16} />
                      )}
                    </label>
                  ))}
                </div>
              </div>
            </section>

            {/* GPS LOCATION */}
            <section className="provider-form-section">
              <div className="provider-section-heading">
                <MapPin size={21} />
                <div>
                  <h2>{t.locationSection}</h2>
                  <p>02 / Garage location</p>
                </div>
              </div>

              <p className="provider-section-description">
                {t.locationDescription}
              </p>

              <div className="provider-location-panel">
                <div className="provider-location-panel-icon">
                  <MapPinned size={27} />
                </div>

                <div className="provider-location-panel-content">
                  <strong>
                    {language === 'si'
                      ? 'ඔබගේ ගරාජයේ ස්ථානය'
                      : 'Set your garage location'}
                  </strong>

                  <p>
                    {language === 'si'
                      ? 'GPS මගින් ස්ථානය ලබාගෙන පසුව අවශ්‍ය පරිදි අගයන් වෙනස් කරන්න.'
                      : 'Use GPS to get your coordinates, then adjust them if needed.'}
                  </p>
                </div>

                <button
                  type="button"
                  className="provider-location-button"
                  onClick={detectLocation}
                  disabled={detecting}
                >
                  {detecting ? (
                    <LoaderCircle className="provider-spinner" size={18} />
                  ) : (
                    <LocateFixed size={18} />
                  )}

                  {detecting ? t.detecting : t.detectLocation}
                </button>
              </div>

              {locationMessage && (
                <div
                  className={`provider-location-message ${
                    locationDetected ? 'success' : 'error'
                  }`}
                >
                  {locationDetected ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <AlertCircle size={17} />
                  )}

                  <span>{locationMessage}</span>
                </div>
              )}

              <div className="provider-coordinate-grid">
                <div className="provider-form-group">
                  <label htmlFor="latitude">{t.latitude} *</label>

                  <input
                    id="latitude"
                    name="latitude"
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    placeholder={t.latitudePlaceholder}
                    value={formData.latitude}
                    onChange={handleCoordinateChange}
                    required
                  />
                </div>

                <div className="provider-form-group">
                  <label htmlFor="longitude">{t.longitude} *</label>

                  <input
                    id="longitude"
                    name="longitude"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    placeholder={t.longitudePlaceholder}
                    value={formData.longitude}
                    onChange={handleCoordinateChange}
                    required
                  />
                </div>
              </div>

              <div className="provider-coordinate-hint">
                <AlertCircle size={16} />
                <span>{t.coordinateHint}</span>
              </div>
            </section>

            {/* DOCUMENT UPLOADS */}
            <section className="provider-form-section">
              <div className="provider-section-heading">
                <FileText size={21} />
                <div>
                  <h2>{t.documentSection}</h2>
                  <p>03 / Verification documents</p>
                </div>
              </div>

              <div className="provider-upload-grid">

                {/* NIC FRONT */}
                <div className="provider-upload-card">
                  <div className="provider-upload-icon">
                    <FileText size={24} />
                  </div>

                  <h3>{t.nicFront} <span>*</span></h3>
                  <p>{t.nicHint}</p>

                  <label className="provider-file-button">
                    <Upload size={17} />
                    {nicFront ? t.selected : t.chooseFile}

                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      onChange={(e) =>
                        handleSingleFile(e, setNicFront, validateImage)
                      }
                    />
                  </label>

                  {nicFront && (
                    <div className="provider-file-name">
                      <span>{nicFront.name}</span>
                      <button
                        type="button"
                        aria-label="Remove NIC front image"
                        onClick={() => setNicFront(null)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>

                {/* NIC BACK */}
                <div className="provider-upload-card">
                  <div className="provider-upload-icon">
                    <FileText size={24} />
                  </div>

                  <h3>{t.nicBack} <span>*</span></h3>
                  <p>{t.nicHint}</p>

                  <label className="provider-file-button">
                    <Upload size={17} />
                    {nicBack ? t.selected : t.chooseFile}

                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      onChange={(e) =>
                        handleSingleFile(e, setNicBack, validateImage)
                      }
                    />
                  </label>

                  {nicBack && (
                    <div className="provider-file-name">
                      <span>{nicBack.name}</span>
                      <button
                        type="button"
                        aria-label="Remove NIC back image"
                        onClick={() => setNicBack(null)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>

                {/* BUSINESS DOCUMENT */}
                <div className="provider-upload-card">
                  <div className="provider-upload-icon">
                    <FileText size={24} />
                  </div>

                  <h3>{t.businessDocument} <span>*</span></h3>
                  <p>{t.documentHint}</p>

                  <label className="provider-file-button">
                    <Upload size={17} />
                    {businessDocument ? t.selected : t.chooseFile}

                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={(e) =>
                        handleSingleFile(e, setBusinessDocument, validateDocument)
                      }
                    />
                  </label>

                  {businessDocument && (
                    <div className="provider-file-name">
                      <span>{businessDocument.name}</span>
                      <button
                        type="button"
                        aria-label="Remove business document"
                        onClick={() => setBusinessDocument(null)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>

                {/* GARAGE IMAGES */}
                <div className="provider-upload-card provider-garage-upload">
                  <div className="provider-upload-icon">
                    <ImagePlus size={24} />
                  </div>

                  <h3>{t.garageImages} <span>*</span></h3>
                  <p>{t.garageHint}</p>

                  <label className="provider-file-button">
                    <ImagePlus size={17} />
                    {garageImages.length
                      ? `${garageImages.length} ${t.selected}`
                      : t.chooseImages}

                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      multiple
                      onChange={handleGarageImages}
                    />
                  </label>

                  {garageImages.map((file, index) => (
                    <div
                      className="provider-file-name"
                      key={`${file.name}-${index}`}
                    >
                      <span>{file.name}</span>

                      <button
                        type="button"
                        aria-label={`Remove garage image ${index + 1}`}
                        onClick={() => {
                          setGarageImages((previous) =>
                            previous.filter((_, i) => i !== index)
                          );
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ERROR MESSAGE */}
            {error && (
              <div className="provider-form-error" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            {/* SUBMIT AREA */}
            <div className="provider-submit-area">
              <div className="provider-security-note">
                <ShieldCheck size={20} />
                <span>{t.security}</span>
              </div>

              <button
                type="submit"
                className="provider-submit-button"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="provider-spinner" size={19} />
                    {t.submitting}
                  </>
                ) : (
                  <>
                    <Upload size={19} />
                    {t.submit}
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

export default ProviderBusinessDetails;
