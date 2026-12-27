
import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';

import {
  CalendarDays,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  ClipboardList,
  MapPin,
  CarFront,
  XCircle,
  CheckCircle,
  Ban,
  BadgeCheck,
  MessageSquareWarning
} from 'lucide-react';

import './CustomerBookingHistory.css';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function CustomerBookingHistory({ language = 'en' }) {
  const isSinhala = language === 'si';

  const t = {
    title: isSinhala ? 'මගේ වෙන්කිරීම්' : 'My Bookings',
    subtitle: isSinhala
      ? 'ඔබගේ සේවා වෙන්කිරීම් සහ ඒවායේ තත්ත්වය මෙතැනින් බලන්න.'
      : 'View your service bookings and their current status.',
    refresh: isSinhala ? 'නැවත ලබාගන්න' : 'Refresh',
    loading: isSinhala ? 'වෙන්කිරීම් ලබාගනිමින්...' : 'Loading bookings...',
    error: isSinhala
      ? 'වෙන්කිරීම් ලබාගැනීමට නොහැකි විය.'
      : 'Unable to load your bookings.',
    loginError: isSinhala
      ? 'Login session එක කල් ඉකුත් වී ඇත. නැවත Login වන්න.'
      : 'Your login session has expired. Please log in again.',
    empty: isSinhala
      ? 'ඔබට තවමත් වෙන්කිරීම් නොමැත.'
      : 'You have no bookings yet.',

    bookingNumber: isSinhala ? 'වෙන්කිරීමේ අංකය' : 'Booking Number',
    provider: isSinhala ? 'සේවා සපයන්නා' : 'Service Provider',
    service: isSinhala ? 'සේවාව' : 'Service',
    vehicle: isSinhala ? 'වාහනය' : 'Vehicle',
    vehicleNumber: isSinhala ? 'වාහන අංකය' : 'Vehicle Number',
    issue: isSinhala ? 'ගැටලුව' : 'Issue Description',
    date: isSinhala ? 'දිනය' : 'Booking Date',
    price: isSinhala ? 'අවසාන මිල' : 'Final Price',
    location: isSinhala ? 'ස්ථානය' : 'Location',

    cancel: isSinhala ? 'වෙන්කිරීම අවලංගු කරන්න' : 'Cancel Booking',
    cancelTitle: isSinhala ? 'වෙන්කිරීම අවලංගු කිරීම' : 'Cancel Booking',
    cancelDescription: isSinhala
      ? 'මෙම වෙන්කිරීම අවලංගු කිරීමට හේතුව ඇතුළත් කරන්න.'
      : 'Please provide a reason for cancelling this booking.',
    cancelPlaceholder: isSinhala
      ? 'ඔබගේ හේතුව මෙහි ඇතුළත් කරන්න...'
      : 'Enter your cancellation reason...',
    cancelConfirm: isSinhala ? 'අවලංගු කරන්න' : 'Confirm Cancellation',
    cancelBack: isSinhala ? 'ආපසු' : 'Back',
    canceling: isSinhala ? 'අවලංගු කරමින්...' : 'Cancelling...',
    cancelSuccess: isSinhala
      ? 'වෙන්කිරීම සාර්ථකව අවලංගු කරන ලදී.'
      : 'Booking cancelled successfully.',
    cancelError: isSinhala
      ? 'වෙන්කිරීම අවලංගු කිරීමට නොහැකි විය.'
      : 'Unable to cancel this booking.',
    reasonRequired: isSinhala
      ? 'කරුණාකර අවලංගු කිරීමට හේතුවක් ඇතුළත් කරන්න.'
      : 'Please enter a cancellation reason.',
    cancelNotAllowed: isSinhala
      ? 'මෙම වෙන්කිරීමේ තත්ත්වය අනුව අවලංගු කළ නොහැක.'
      : 'This booking can no longer be cancelled.',

    confirmPrice: isSinhala ? 'මිල තහවුරු කරන්න' : 'Confirm Price',
    confirmingPrice: isSinhala ? 'තහවුරු කරමින්...' : 'Confirming...',
    confirmSuccess: isSinhala
      ? 'මිල සාර්ථකව තහවුරු කරන ලදී. සේවාව සම්පූර්ණයි.'
      : 'Price confirmed successfully. Booking completed.',
    confirmError: isSinhala
      ? 'මිල තහවුරු කිරීමට නොහැකි විය.'
      : 'Unable to confirm the final price.',
    confirmNotAllowed: isSinhala
      ? 'මෙම වෙන්කිරීමේ මිල දැන් තහවුරු කළ නොහැක.'
      : 'This booking cannot be confirmed at this time.',

    disputePrice: isSinhala
      ? 'මිල පිළිබඳ විවාද කරන්න'
      : 'Dispute Price',
    disputeTitle: isSinhala
      ? 'මිල පිළිබඳ විවාදය'
      : 'Dispute Final Price',
    disputeDescription: isSinhala
      ? 'අවසාන මිල පිළිබඳ ඔබගේ ගැටලුව සඳහන් කරන්න.'
      : 'Please explain why you disagree with the final price.',
    disputePlaceholder: isSinhala
      ? 'ඔබගේ ගැටලුව මෙහි ඇතුළත් කරන්න...'
      : 'Enter your dispute reason...',
    submitDispute: isSinhala
      ? 'විවාදය යොමු කරන්න'
      : 'Submit Dispute',
    disputing: isSinhala
      ? 'යොමු කරමින්...'
      : 'Submitting...',
    disputeSuccess: isSinhala
      ? 'ඔබගේ මිල පිළිබඳ විවාදය සාර්ථකව යොමු කරන ලදී.'
      : 'Your price dispute has been submitted successfully.',
    disputeError: isSinhala
      ? 'මිල පිළිබඳ විවාදය යොමු කිරීමට නොහැකි විය.'
      : 'Unable to submit your price dispute.',
    disputeReasonRequired: isSinhala
      ? 'කරුණාකර විවාදයට හේතුවක් ඇතුළත් කරන්න.'
      : 'Please enter a dispute reason.',
    disputeNotAllowed: isSinhala
      ? 'මෙම වෙන්කිරීම සඳහා දැන් විවාදයක් යොමු කළ නොහැක.'
      : 'This booking cannot be disputed at this time.',

    statuses: {
      pending: isSinhala ? 'අනුමැතිය බලාපොරොත්තුවෙන්' : 'Pending',
      accepted: isSinhala ? 'පිළිගෙන ඇත' : 'Accepted',
      rejected: isSinhala ? 'ප්‍රතික්ෂේප කර ඇත' : 'Rejected',
      in_progress: isSinhala ? 'සේවාව සිදු කරමින්' : 'In Progress',
      awaiting_price_confirmation: isSinhala
        ? 'මිල තහවුරු කිරීම බලාපොරොත්තුවෙන්'
        : 'Awaiting Price Confirmation',
      price_disputed: isSinhala
        ? 'මිල පිළිබඳ විවාදයක්'
        : 'Price Disputed',
      completed: isSinhala ? 'සම්පූර්ණයි' : 'Completed',
      cancelled: isSinhala ? 'අවලංගු කර ඇත' : 'Cancelled'
    }
  };

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Cancellation states
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState('');

  // Price confirmation states
  const [confirmingBooking, setConfirmingBooking] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  // Price dispute states
  const [disputingBooking, setDisputingBooking] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeLoading, setDisputeLoading] = useState(false);
  const [disputeError, setDisputeError] = useState('');

  // Shared success message
  const [successMessage, setSuccessMessage] = useState('');

  const getToken = () =>
    localStorage.getItem('nextgarage_token') ||
    sessionStorage.getItem('nextgarage_token');

  // Fetch booking history
  const fetchBookings = useCallback(async () => {
    const token = getToken();

    if (!token) {
      setError(t.loginError);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.get(
        `${API_URL}/customer/bookings/my-bookings`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setBookings(response.data.bookings || []);

    } catch (err) {
      console.error('Booking history error:', err);

      if (err.response?.status === 401 || err.response?.status === 403) {
        setError(t.loginError);
      } else {
        setError(err.response?.data?.message || t.error);
      }

    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  // Format date
  const formatDate = (dateValue) => {
    if (!dateValue) return '—';

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleString(
      isSinhala ? 'si-LK' : 'en-LK',
      {
        dateStyle: 'medium',
        timeStyle: 'short'
      }
    );
  };

  // Status CSS class
  const getStatusClass = (status) => {
    const allowedStatuses = [
      'pending',
      'accepted',
      'rejected',
      'in_progress',
      'awaiting_price_confirmation',
      'price_disputed',
      'completed',
      'cancelled'
    ];

    return allowedStatuses.includes(status)
      ? status
      : 'unknown';
  };

  // Open cancellation form
  const openCancelForm = (booking) => {
    setSelectedBooking(booking);
    setCancelReason('');
    setCancelError('');

    setConfirmingBooking(null);
    setConfirmError('');

    setDisputingBooking(null);
    setDisputeReason('');
    setDisputeError('');

    setSuccessMessage('');
  };

  // Close cancellation form
  const closeCancelForm = () => {
    if (cancelLoading) return;

    setSelectedBooking(null);
    setCancelReason('');
    setCancelError('');
  };

  // Cancel booking
  const handleCancelBooking = async () => {
    const reason = cancelReason.trim();

    if (!reason) {
      setCancelError(t.reasonRequired);
      return;
    }

    if (reason.length > 500) {
      setCancelError(
        isSinhala
          ? 'හේතුව අකුරු 500කට වඩා දිගු විය නොහැක.'
          : 'Reason cannot exceed 500 characters.'
      );
      return;
    }

    if (
      !selectedBooking ||
      !['pending', 'accepted'].includes(selectedBooking.status)
    ) {
      setCancelError(t.cancelNotAllowed);
      return;
    }

    const token = getToken();

    if (!token) {
      setCancelError(t.loginError);
      return;
    }

    setCancelLoading(true);
    setCancelError('');

    try {
      await axios.patch(
        `${API_URL}/customer/bookings/cancel`,
        {
          bookingNumber: selectedBooking.bookingNumber,
          reason
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setSelectedBooking(null);
      setCancelReason('');
      setSuccessMessage(t.cancelSuccess);

      await fetchBookings();

    } catch (err) {
      console.error('Cancel booking error:', err);

      if (err.response?.status === 401 || err.response?.status === 403) {
        setCancelError(t.loginError);
      } else if (err.response?.status === 409) {
        setCancelError(t.cancelNotAllowed);
        await fetchBookings();
      } else {
        setCancelError(err.response?.data?.message || t.cancelError);
      }

    } finally {
      setCancelLoading(false);
    }
  };

  // Open price confirmation
  const openConfirmPrice = (booking) => {
    setConfirmingBooking(booking);
    setConfirmError('');

    setSelectedBooking(null);
    setCancelError('');

    setDisputingBooking(null);
    setDisputeReason('');
    setDisputeError('');

    setSuccessMessage('');
  };

  // Close price confirmation
  const closeConfirmPrice = () => {
    if (confirmLoading) return;

    setConfirmingBooking(null);
    setConfirmError('');
  };

  // Confirm final price
  const handleConfirmPrice = async () => {
    if (!confirmingBooking?.bookingNumber) {
      setConfirmError(t.confirmError);
      return;
    }

    if (
      confirmingBooking.status !== 'awaiting_price_confirmation' ||
      confirmingBooking.finalPrice === null ||
      confirmingBooking.finalPrice === undefined
    ) {
      setConfirmError(t.confirmNotAllowed);
      return;
    }

    const token = getToken();

    if (!token) {
      setConfirmError(t.loginError);
      return;
    }

    setConfirmLoading(true);
    setConfirmError('');

    try {
      await axios.patch(
        `${API_URL}/customer/bookings/confirm-price`,
        {
          bookingNumber: confirmingBooking.bookingNumber
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setConfirmingBooking(null);
      setSuccessMessage(t.confirmSuccess);

      await fetchBookings();

    } catch (err) {
      console.error('Confirm price error:', err);

      if (err.response?.status === 401 || err.response?.status === 403) {
        setConfirmError(t.loginError);
      } else if (err.response?.status === 409) {
        setConfirmError(t.confirmNotAllowed);
        await fetchBookings();
      } else {
        setConfirmError(err.response?.data?.message || t.confirmError);
      }

    } finally {
      setConfirmLoading(false);
    }
  };

  // Open price dispute form
  const openDisputeForm = (booking) => {
    setDisputingBooking(booking);
    setDisputeReason('');
    setDisputeError('');

    setSelectedBooking(null);
    setCancelError('');

    setConfirmingBooking(null);
    setConfirmError('');

    setSuccessMessage('');
  };

  // Close price dispute form
  const closeDisputeForm = () => {
    if (disputeLoading) return;

    setDisputingBooking(null);
    setDisputeReason('');
    setDisputeError('');
  };

  // Submit price dispute
  const handleDisputePrice = async () => {
    const reason = disputeReason.trim();

    if (!reason) {
      setDisputeError(t.disputeReasonRequired);
      return;
    }

    if (reason.length > 500) {
      setDisputeError(
        isSinhala
          ? 'හේතුව අකුරු 500කට වඩා දිගු විය නොහැක.'
          : 'Reason cannot exceed 500 characters.'
      );
      return;
    }

    if (
      !disputingBooking ||
      disputingBooking.status !== 'awaiting_price_confirmation'
    ) {
      setDisputeError(t.disputeNotAllowed);
      return;
    }

    const token = getToken();

    if (!token) {
      setDisputeError(t.loginError);
      return;
    }

    setDisputeLoading(true);
    setDisputeError('');

    try {
      await axios.patch(
        `${API_URL}/customer/bookings/dispute-price`,
        {
          bookingNumber: disputingBooking.bookingNumber,
          reason
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setDisputingBooking(null);
      setDisputeReason('');
      setSuccessMessage(t.disputeSuccess);

      await fetchBookings();

    } catch (err) {
      console.error('Dispute price error:', err);

      if (err.response?.status === 401 || err.response?.status === 403) {
        setDisputeError(t.loginError);
      } else if (err.response?.status === 409) {
        setDisputeError(t.disputeNotAllowed);
        await fetchBookings();
      } else {
        setDisputeError(err.response?.data?.message || t.disputeError);
      }

    } finally {
      setDisputeLoading(false);
    }
  };

  // Disable actions while another action is processing
  const actionLoading =
    cancelLoading || confirmLoading || disputeLoading;

  return (
    <section className="booking-history-section">

      <div className="booking-history-header">

        <div>
          <h2>
            <ClipboardList size={23} />
            {t.title}
          </h2>

          <p>{t.subtitle}</p>
        </div>

        <button
          type="button"
          className="booking-history-refresh"
          onClick={fetchBookings}
          disabled={loading || actionLoading}
        >
          {loading ? (
            <LoaderCircle className="booking-history-spinner" size={17} />
          ) : (
            <RefreshCw size={17} />
          )}

          {t.refresh}
        </button>

      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="booking-history-success">
          <CheckCircle size={19} />
          <span>{successMessage}</span>

          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            aria-label="Close"
          >
            ×
          </button>
        </div>
      )}

      {/* Cancellation Form */}
      {selectedBooking && (
        <div className="booking-cancel-panel">

          <div className="booking-cancel-heading">
            <XCircle size={22} />

            <div>
              <h3>{t.cancelTitle}</h3>
              <p>{selectedBooking.bookingNumber}</p>
            </div>
          </div>

          <p>{t.cancelDescription}</p>

          <textarea
            value={cancelReason}
            onChange={(e) => {
              setCancelReason(e.target.value);
              setCancelError('');
            }}
            placeholder={t.cancelPlaceholder}
            maxLength={500}
            rows={4}
            disabled={cancelLoading}
          />

          <small>{cancelReason.length}/500</small>

          {cancelError && (
            <div className="booking-cancel-error">
              <AlertCircle size={17} />
              <span>{cancelError}</span>
            </div>
          )}

          <div className="booking-cancel-actions">

            <button
              type="button"
              className="booking-cancel-back"
              onClick={closeCancelForm}
              disabled={cancelLoading}
            >
              {t.cancelBack}
            </button>

            <button
              type="button"
              className="booking-cancel-confirm"
              onClick={handleCancelBooking}
              disabled={cancelLoading}
            >
              {cancelLoading ? (
                <LoaderCircle size={17} className="booking-history-spinner" />
              ) : (
                <Ban size={17} />
              )}

              {cancelLoading ? t.canceling : t.cancelConfirm}
            </button>

          </div>

        </div>
      )}

      {/* Price Confirmation Panel */}
      {confirmingBooking && (
        <div className="booking-price-confirm-panel">

          <div className="booking-price-confirm-heading">
            <BadgeCheck size={23} />

            <div>
              <h3>{t.confirmPrice}</h3>
              <p>{confirmingBooking.bookingNumber}</p>
            </div>
          </div>

          <div className="booking-price-confirm-amount">
            <span>{t.price}</span>

            <strong>
              LKR {Number(confirmingBooking.finalPrice).toLocaleString()}
            </strong>
          </div>

          {confirmError && (
            <div className="booking-cancel-error">
              <AlertCircle size={17} />
              <span>{confirmError}</span>
            </div>
          )}

          <div className="booking-cancel-actions">

            <button
              type="button"
              className="booking-cancel-back"
              onClick={closeConfirmPrice}
              disabled={confirmLoading}
            >
              {t.cancelBack}
            </button>

            <button
              type="button"
              className="booking-price-confirm-button"
              onClick={handleConfirmPrice}
              disabled={confirmLoading}
            >
              {confirmLoading ? (
                <LoaderCircle size={17} className="booking-history-spinner" />
              ) : (
                <CheckCircle size={17} />
              )}

              {confirmLoading ? t.confirmingPrice : t.confirmPrice}
            </button>

          </div>

        </div>
      )}

      {/* Price Dispute Panel */}
      {disputingBooking && (
        <div className="booking-dispute-panel">

          <div className="booking-dispute-heading">
            <MessageSquareWarning size={23} />

            <div>
              <h3>{t.disputeTitle}</h3>
              <p>{disputingBooking.bookingNumber}</p>
            </div>
          </div>

          <div className="booking-price-confirm-amount">
            <span>{t.price}</span>

            <strong>
              LKR {Number(disputingBooking.finalPrice).toLocaleString()}
            </strong>
          </div>

          <p>{t.disputeDescription}</p>

          <textarea
            value={disputeReason}
            onChange={(e) => {
              setDisputeReason(e.target.value);
              setDisputeError('');
            }}
            placeholder={t.disputePlaceholder}
            maxLength={500}
            rows={4}
            disabled={disputeLoading}
          />

          <small>{disputeReason.length}/500</small>

          {disputeError && (
            <div className="booking-cancel-error">
              <AlertCircle size={17} />
              <span>{disputeError}</span>
            </div>
          )}

          <div className="booking-cancel-actions">

            <button
              type="button"
              className="booking-cancel-back"
              onClick={closeDisputeForm}
              disabled={disputeLoading}
            >
              {t.cancelBack}
            </button>

            <button
              type="button"
              className="booking-dispute-submit"
              onClick={handleDisputePrice}
              disabled={disputeLoading}
            >
              {disputeLoading ? (
                <LoaderCircle size={17} className="booking-history-spinner" />
              ) : (
                <MessageSquareWarning size={17} />
              )}

              {disputeLoading ? t.disputing : t.submitDispute}
            </button>

          </div>

        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="booking-history-loading">
          <LoaderCircle
            size={30}
            className="booking-history-spinner"
          />
          <p>{t.loading}</p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="booking-history-error">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && bookings.length === 0 && (
        <div className="booking-history-empty">
          <ClipboardList size={42} />
          <p>{t.empty}</p>
        </div>
      )}

      {/* Booking List */}
      {!loading && !error && bookings.length > 0 && (
        <div className="booking-history-list">

          {bookings.map((booking) => {
            const status = booking.status || 'unknown';

            const providerName =
              booking.provider?.businessName ||
              booking.provider?.name ||
              '—';

            const serviceName =
              booking.service?.serviceName || '—';

            return (
              <article
                className="booking-history-card"
                key={booking._id || booking.bookingNumber}
              >

                <div className="booking-history-card-top">

                  <div>
                    <span className="booking-history-number-label">
                      {t.bookingNumber}
                    </span>

                    <h3>{booking.bookingNumber || '—'}</h3>
                  </div>

                  <span
                    className={`booking-status-badge ${getStatusClass(status)}`}
                  >
                    {t.statuses[status] || status}
                  </span>

                </div>

                <div className="booking-history-details">

                  <div className="booking-history-detail">
                    <strong>{t.provider}</strong>
                    <span>{providerName}</span>
                  </div>

                  <div className="booking-history-detail">
                    <strong>{t.service}</strong>
                    <span>{serviceName}</span>
                  </div>

                  <div className="booking-history-detail">
                    <strong>
                      <CarFront size={15} />
                      {t.vehicle}
                    </strong>
                    <span>{booking.vehicleType || '—'}</span>
                  </div>

                  {booking.vehicleNumber && (
                    <div className="booking-history-detail">
                      <strong>{t.vehicleNumber}</strong>
                      <span>{booking.vehicleNumber}</span>
                    </div>
                  )}

                  <div className="booking-history-detail">
                    <strong>
                      <CalendarDays size={15} />
                      {t.date}
                    </strong>
                    <span>{formatDate(booking.createdAt)}</span>
                  </div>

                  {booking.locationAddress && (
                    <div className="booking-history-detail">
                      <strong>
                        <MapPin size={15} />
                        {t.location}
                      </strong>
                      <span>{booking.locationAddress}</span>
                    </div>
                  )}

                  {booking.finalPrice !== null &&
                    booking.finalPrice !== undefined && (
                      <div className="booking-history-detail">
                        <strong>{t.price}</strong>
                        <span>
                          LKR {Number(booking.finalPrice).toLocaleString()}
                        </span>
                      </div>
                    )}

                </div>

                {booking.issueDescription && (
                  <div className="booking-history-issue">
                    <strong>{t.issue}</strong>
                    <p>{booking.issueDescription}</p>
                  </div>
                )}

                {/* Cancel: Pending and Accepted */}
                {['pending', 'accepted'].includes(status) && (
                  <div className="booking-history-actions">
                    <button
                      type="button"
                      className="booking-history-cancel-button"
                      onClick={() => openCancelForm(booking)}
                      disabled={actionLoading}
                    >
                      <XCircle size={17} />
                      {t.cancel}
                    </button>
                  </div>
                )}

                {/* Confirm and Dispute: Awaiting Price Confirmation */}
                {status === 'awaiting_price_confirmation' &&
                  booking.finalPrice !== null &&
                  booking.finalPrice !== undefined && (
                    <div className="booking-history-actions">

                      <button
                        type="button"
                        className="booking-price-confirm-button"
                        onClick={() => openConfirmPrice(booking)}
                        disabled={actionLoading}
                      >
                        <BadgeCheck size={17} />
                        {t.confirmPrice}
                      </button>

                      <button
                        type="button"
                        className="booking-dispute-button"
                        onClick={() => openDisputeForm(booking)}
                        disabled={actionLoading}
                      >
                        <MessageSquareWarning size={17} />
                        {t.disputePrice}
                      </button>

                    </div>
                  )}

              </article>
            );
          })}

        </div>
      )}

    </section>
  );
}

export default CustomerBookingHistory;
