
import { useState } from "react";
import axios from "axios";

import {
  X,
  Car,
  MapPin,
  Phone,
  User,
  FileText,
  LoaderCircle,
  AlertCircle,
  CheckCircle,
  Wrench
} from "lucide-react";

import "./CustomerBookingModal.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function CustomerBookingModal({
  provider,
  service,
  account,
  location,
  locationName,
  language = "en",
  onClose,
  onSuccess
}) {
  const isSinhala = language === "si";

  const t = {
    title: isSinhala ? "සේවා වෙන් කිරීම" : "Book a Service",
    subtitle: isSinhala
      ? "ඔබගේ වාහන සේවා ඉල්ලීම ඉදිරිපත් කරන්න."
      : "Submit your vehicle service request.",
    customerName: isSinhala ? "ඔබගේ නම" : "Your Name",
    phone: isSinhala ? "දුරකථන අංකය" : "Phone Number",
    vehicleType: isSinhala ? "වාහන වර්ගය" : "Vehicle Type",
    vehicleNumber: isSinhala ? "වාහන අංකය" : "Vehicle Number",
    issue: isSinhala ? "වාහනයේ ගැටලුව විස්තර කරන්න" : "Describe Your Vehicle Problem",
    location: isSinhala ? "සේවා ස්ථානය" : "Service Location",
    provider: isSinhala ? "සේවා සපයන්නා" : "Service Provider",
    selectedService: isSinhala ? "තෝරාගත් සේවාව" : "Selected Service",
    selectVehicle: isSinhala ? "වාහන වර්ගය තෝරන්න" : "Select vehicle type",
    car: isSinhala ? "මෝටර් රථය" : "Car",
    motorcycle: isSinhala ? "යතුරුපැදිය" : "Motorcycle",
    van: isSinhala ? "වෑන් රථය" : "Van",
    threeWheeler: isSinhala ? "ත්‍රිරෝද රථය" : "Three Wheeler",
    lorry: isSinhala ? "ලොරි රථය" : "Lorry",
    other: isSinhala ? "වෙනත්" : "Other",
    optional: isSinhala ? "විකල්ප" : "Optional",
    required: isSinhala ? "මෙම තොරතුර අවශ්‍යයි." : "This field is required.",
    invalidPhone: isSinhala
      ? "නිවැරදි දුරකථන අංකයක් ඇතුළත් කරන්න."
      : "Please enter a valid phone number.",
    detectLocation: isSinhala
      ? "පළමුව ඔබගේ ස්ථානය හඳුනාගන්න."
      : "Please detect your location first.",
    submit: isSinhala ? "Booking ඉල්ලීම යවන්න" : "Submit Booking Request",
    submitting: isSinhala ? "යවමින්..." : "Submitting...",
    cancel: isSinhala ? "අවලංගු කරන්න" : "Cancel",
    success: isSinhala
      ? "Booking ඉල්ලීම සාර්ථකව යවන ලදී."
      : "Booking request submitted successfully.",
    error: isSinhala
      ? "Booking ඉල්ලීම යැවීමට නොහැකි විය."
      : "Unable to submit booking request.",
    locationNotAvailable: isSinhala
      ? "ස්ථානය ලබාගෙන නොමැත."
      : "Location not available.",
    serviceNote: isSinhala
      ? "අවසාන මිල සේවා සපයන්නා විසින් තහවුරු කරනු ඇත."
      : "The final price will be confirmed by the service provider."
  };

  const [formData, setFormData] = useState({
    customerName:
      account?.name ||
      account?.customerName ||
      account?.fullName ||
      "",
    customerPhone:
      account?.phone ||
      account?.phoneNumber ||
      account?.mobile ||
      "",
    vehicleType: "",
    vehicleNumber: "",
    issueDescription: ""
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const providerName =
    provider?.businessName || provider?.name || "Garage";

  const serviceName =
    service?.serviceName || service?.category || "Vehicle Service";

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: ""
    }));

    setSubmitError("");
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.customerName.trim()) {
      newErrors.customerName = t.required;
    } else if (formData.customerName.trim().length > 100) {
      newErrors.customerName = isSinhala
        ? "නම අක්ෂර 100කට වඩා දිගු විය නොහැක."
        : "Name cannot exceed 100 characters.";
    }

    if (!formData.customerPhone.trim()) {
      newErrors.customerPhone = t.required;
    } else if (
      !/^[0-9+\-\s()]{7,20}$/.test(formData.customerPhone.trim())
    ) {
      newErrors.customerPhone = t.invalidPhone;
    }

    if (!formData.vehicleType) {
      newErrors.vehicleType = t.required;
    }

    if (formData.vehicleNumber.trim().length > 30) {
      newErrors.vehicleNumber = isSinhala
        ? "වාහන අංකය අක්ෂර 30කට වඩා දිගු විය නොහැක."
        : "Vehicle number cannot exceed 30 characters.";
    }

    if (!formData.issueDescription.trim()) {
      newErrors.issueDescription = t.required;
    } else if (formData.issueDescription.trim().length > 1000) {
      newErrors.issueDescription = isSinhala
        ? "විස්තරය අක්ෂර 1000කට වඩා දිගු විය නොහැක."
        : "Description cannot exceed 1000 characters.";
    }

    if (
      !location ||
      typeof location.latitude !== "number" ||
      typeof location.longitude !== "number"
    ) {
      newErrors.location = t.detectLocation;
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) return;

    setSubmitError("");

    if (!validateForm()) return;

    setSubmitting(true);

    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `booking-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const payload = {
        providerId: provider._id,
        ...(service?._id ? { serviceId: service._id } : {}),
        customerName: formData.customerName.trim(),
        customerPhone: formData.customerPhone.trim(),
        vehicleType: formData.vehicleType,
        ...(formData.vehicleNumber.trim()
          ? { vehicleNumber: formData.vehicleNumber.trim() }
          : {}),
        issueDescription: formData.issueDescription.trim(),
        longitude: location.longitude,
        latitude: location.latitude,
        ...(locationName
          ? { locationAddress: locationName }
          : {})
      };

      const response = await axios.post(
        `${API_URL}/customer/bookings`,
        payload,
        {
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey
          }
        }
      );

      if (!response.data?.success || !response.data?.booking) {
        throw new Error(
          response.data?.message || t.error
        );
      }

      onSuccess(response.data.booking);

    } catch (error) {
      console.error("Booking submission error:", error);

      setSubmitError(
        error.response?.data?.message ||
          error.message ||
          t.error
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="customer-booking-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        className="customer-booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-booking-title"
      >
        {/* Header */}
        <div className="customer-booking-header">
          <div>
            <span className="customer-booking-eyebrow">
              NEXTGARAGE LK
            </span>

            <h2 id="customer-booking-title">{t.title}</h2>
            <p>{t.subtitle}</p>
          </div>

          <button
            type="button"
            className="customer-booking-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
          >
            <X size={21} />
          </button>
        </div>

        <form
          className="customer-booking-form"
          onSubmit={handleSubmit}
        >
          {/* Selected Provider */}
          <div className="customer-booking-provider-info">
            <div className="customer-booking-provider-icon">
              <Wrench size={23} />
            </div>

            <div>
              <span>{t.provider}</span>
              <strong>{providerName}</strong>
              <small>{serviceName}</small>
            </div>
          </div>

          {/* Customer Details */}
          <div className="customer-booking-section">
            <h3>
              <User size={18} />
              {isSinhala ? "පාරිභෝගික විස්තර" : "Customer Details"}
            </h3>

            <div className="customer-booking-field">
              <label htmlFor="booking-customer-name">
                {t.customerName} *
              </label>

              <div className="customer-booking-input-wrapper">
                <User size={17} />

                <input
                  id="booking-customer-name"
                  type="text"
                  name="customerName"
                  placeholder={t.customerName}
                  value={formData.customerName}
                  onChange={handleChange}
                  maxLength={100}
                  required
                />
              </div>

              {errors.customerName && (
                <span className="customer-booking-field-error">
                  {errors.customerName}
                </span>
              )}
            </div>

            <div className="customer-booking-field">
              <label htmlFor="booking-customer-phone">
                {t.phone} *
              </label>

              <div className="customer-booking-input-wrapper">
                <Phone size={17} />

                <input
                  id="booking-customer-phone"
                  type="tel"
                  name="customerPhone"
                  placeholder="07XXXXXXXX"
                  value={formData.customerPhone}
                  onChange={handleChange}
                  maxLength={20}
                  required
                />
              </div>

              {errors.customerPhone && (
                <span className="customer-booking-field-error">
                  {errors.customerPhone}
                </span>
              )}
            </div>
          </div>

          {/* Vehicle Details */}
          <div className="customer-booking-section">
            <h3>
              <Car size={18} />
              {isSinhala ? "වාහන විස්තර" : "Vehicle Details"}
            </h3>

            <div className="customer-booking-field">
              <label htmlFor="booking-vehicle-type">
                {t.vehicleType} *
              </label>

              <select
                id="booking-vehicle-type"
                name="vehicleType"
                value={formData.vehicleType}
                onChange={handleChange}
                required
              >
                <option value="">{t.selectVehicle}</option>
                <option value="Car">{t.car}</option>
                <option value="Motorcycle">{t.motorcycle}</option>
                <option value="Van">{t.van}</option>
                <option value="Three Wheeler">{t.threeWheeler}</option>
                <option value="Lorry">{t.lorry}</option>
                <option value="Other">{t.other}</option>
              </select>

              {errors.vehicleType && (
                <span className="customer-booking-field-error">
                  {errors.vehicleType}
                </span>
              )}
            </div>

            <div className="customer-booking-field">
              <label htmlFor="booking-vehicle-number">
                {t.vehicleNumber}
                <span> ({t.optional})</span>
              </label>

              <input
                id="booking-vehicle-number"
                type="text"
                name="vehicleNumber"
                placeholder="ABC-1234"
                value={formData.vehicleNumber}
                onChange={handleChange}
                maxLength={30}
              />

              {errors.vehicleNumber && (
                <span className="customer-booking-field-error">
                  {errors.vehicleNumber}
                </span>
              )}
            </div>
          </div>

          {/* Problem Description */}
          <div className="customer-booking-section">
            <h3>
              <FileText size={18} />
              {isSinhala ? "සේවා ගැටලුව" : "Service Problem"}
            </h3>

            <div className="customer-booking-field">
              <label htmlFor="booking-issue">
                {t.issue} *
              </label>

              <textarea
                id="booking-issue"
                name="issueDescription"
                rows={4}
                placeholder={
                  isSinhala
                    ? "ඔබගේ වාහනයේ ඇති ගැටලුව විස්තර කරන්න..."
                    : "Describe the problem with your vehicle..."
                }
                value={formData.issueDescription}
                onChange={handleChange}
                maxLength={1000}
                required
              />

              <small className="customer-booking-character-count">
                {formData.issueDescription.length}/1000
              </small>

              {errors.issueDescription && (
                <span className="customer-booking-field-error">
                  {errors.issueDescription}
                </span>
              )}
            </div>
          </div>

          {/* Location */}
          <div className="customer-booking-location">
            <div className="customer-booking-location-icon">
              <MapPin size={20} />
            </div>

            <div>
              <strong>{t.location}</strong>
              <p>
                {locationName || t.locationNotAvailable}
              </p>

              {location && (
                <small>
                  {location.latitude.toFixed(6)},{" "}
                  {location.longitude.toFixed(6)}
                </small>
              )}
            </div>
          </div>

          {errors.location && (
            <div className="customer-booking-error">
              <AlertCircle size={17} />
              {errors.location}
            </div>
          )}

          {/* Price Notice */}
          <div className="customer-booking-price-note">
            {t.serviceNote}
          </div>

          {/* Submit Error */}
          {submitError && (
            <div className="customer-booking-error">
              <AlertCircle size={18} />
              {submitError}
            </div>
          )}

          {/* Actions */}
          <div className="customer-booking-actions">
            <button
              type="button"
              className="customer-booking-cancel"
              onClick={onClose}
              disabled={submitting}
            >
              {t.cancel}
            </button>

            <button
              type="submit"
              className="customer-booking-submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="customer-booking-spin"
                  />
                  {t.submitting}
                </>
              ) : (
                <>
                  <CheckCircle size={18} />
                  {t.submit}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CustomerBookingModal;
