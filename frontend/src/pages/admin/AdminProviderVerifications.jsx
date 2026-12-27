
import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  RefreshCw,
  Clock,
  MapPin,
  Phone,
  Mail,
  FileCheck,
  FileText,
  Image,
  Eye,
  CheckCircle,
  XCircle,
  X,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminProviderVerifications.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const AdminProviderVerifications = () => {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [actionLoading, setActionLoading] = useState("");
  const [rejectProviderId, setRejectProviderId] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const language = localStorage.getItem("nextgarage_language") || "en";
  const isSinhala = language === "si";

  const t = {
    title: "Provider Verification",
    subtitle: isSinhala
      ? "අනුමැතිය බලාපොරොත්තුවෙන් සිටින සේවා සපයන්නන්"
      : "Review service provider applications awaiting approval",
    pending: isSinhala ? "අනුමැතිය බලාපොරොත්තුවෙන්" : "Pending Applications",
    refresh: isSinhala ? "නැවත ලබාගන්න" : "Refresh",
    loading: isSinhala ? "තොරතුරු ලබාගනිමින්..." : "Loading applications...",
    empty: isSinhala
      ? "දැනට Pending applications නොමැත."
      : "There are no pending applications.",
    address: isSinhala ? "ලිපිනය" : "Address",
    phone: isSinhala ? "දුරකථන අංකය" : "Phone",
    email: isSinhala ? "Email ලිපිනය" : "Email",
    submitted: isSinhala ? "ඉදිරිපත් කළ දිනය" : "Submitted Date",
    documents: isSinhala ? "ලේඛන" : "Documents",
    nicFront: isSinhala ? "NIC ඉදිරිපස" : "NIC Front",
    nicBack: isSinhala ? "NIC පිටුපස" : "NIC Back",
    businessDocument: isSinhala
      ? "ව්‍යාපාර ලියාපදිංචි ලේඛනය"
      : "Business Registration Document",
    garageImages: isSinhala ? "ගරාජ් ඡායාරූප" : "Garage Photos",
    view: isSinhala ? "බලන්න" : "View",
    approve: isSinhala ? "අනුමත කරන්න" : "Approve",
    reject: isSinhala ? "ප්‍රතික්ෂේප කරන්න" : "Reject",
    rejectTitle: isSinhala ? "ප්‍රතික්ෂේප කිරීමේ හේතුව" : "Rejection Reason",
    rejectPlaceholder: isSinhala
      ? "ප්‍රතික්ෂේප කිරීමට හේතුව ඇතුළත් කරන්න..."
      : "Enter the reason for rejection...",
    cancel: isSinhala ? "අවලංගු කරන්න" : "Cancel",
    confirmReject: isSinhala ? "ප්‍රතික්ෂේප කිරීම තහවුරු කරන්න" : "Confirm Rejection",
    approved: isSinhala
      ? "Provider සාර්ථකව අනුමත කරන ලදී."
      : "Provider approved successfully.",
    rejected: isSinhala
      ? "Provider ප්‍රතික්ෂේප කරන ලදී."
      : "Provider rejected successfully.",
    previewError: isSinhala
      ? "ලේඛනය පෙන්විය නොහැක."
      : "Unable to preview this document.",
    error: isSinhala
      ? "තොරතුරු ලබාගැනීමට නොහැකි විය."
      : "Unable to load provider applications.",
    noDocument: isSinhala ? "ලේඛනයක් නොමැත" : "Document not available",
    reasonRequired: isSinhala
      ? "කරුණාකර ප්‍රතික්ෂේප කිරීමේ හේතුව ඇතුළත් කරන්න."
      : "Please enter a rejection reason.",
    confirmApprove: isSinhala
      ? "මෙම Provider අනුමත කිරීමට අවශ්‍යද?"
      : "Are you sure you want to approve this provider?",
    close: isSinhala ? "වසන්න" : "Close",
  };

  const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

  const getAuthConfig = () => {
    const token = getToken();

    if (!token) {
      throw new Error(
        isSinhala
          ? "Admin login අවශ්‍යයි."
          : "Administrator login is required."
      );
    }

    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  const fetchPendingProviders = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setActionMessage("");
      setActionError("");

      const response = await axios.get(
        `${API_URL}/admin/providers/pending`,
        getAuthConfig()
      );

      setProviders(response.data.providers || []);
    } catch (err) {
      console.error("Pending providers error:", err);

      if (err.response?.status === 401 || err.response?.status === 403) {
        setError(
          isSinhala
            ? "Admin අවසරය නොමැත. නැවත Login වන්න."
            : "Admin access denied. Please log in again."
        );
      } else {
        setError(err.response?.data?.message || err.message || t.error);
      }

      setProviders([]);
    } finally {
      setLoading(false);
    }
  }, [isSinhala]);

  useEffect(() => {
    fetchPendingProviders();
  }, [fetchPendingProviders]);

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString(
      isSinhala ? "si-LK" : "en-GB",
      {
        year: "numeric",
        month: "short",
        day: "numeric",
      }
    );
  };

  // Secure document preview using Admin authentication
  const openDocument = async (provider, documentType, title, index) => {
    try {
      setPreviewLoading(true);
      setPreview(null);
      setActionError("");

      const indexPart =
        index !== undefined && index !== null ? `/${index}` : "";

      const response = await axios.get(
        `${API_URL}/admin/providers/${provider._id}/documents/${documentType}${indexPart}`,
        {
          ...getAuthConfig(),
          responseType: "blob",
        }
      );

      const contentType =
        response.headers["content-type"] ||
        response.data.type ||
        "application/octet-stream";

      const blob = new Blob([response.data], {
        type: contentType,
      });

      const objectUrl = URL.createObjectURL(blob);

      setPreview({
        title,
        url: objectUrl,
        contentType,
      });
    } catch (err) {
      console.error("Document preview error:", err);
      setActionError(
        err.response?.data?.message || t.previewError
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (preview?.url) {
      URL.revokeObjectURL(preview.url);
    }

    setPreview(null);
  };

  // Approve provider
  const handleApprove = async (provider) => {
    const confirmed = window.confirm(t.confirmApprove);

    if (!confirmed) return;

    try {
      setActionLoading(provider._id);
      setActionError("");
      setActionMessage("");

      await axios.patch(
        `${API_URL}/admin/providers/${provider._id}/approve`,
        {},
        getAuthConfig()
      );

      setActionMessage(t.approved);

      await fetchPendingProviders();
    } catch (err) {
      console.error("Approve provider error:", err);

      setActionError(
        err.response?.data?.message ||
          (isSinhala
            ? "Provider අනුමත කිරීමට නොහැකි විය."
            : "Unable to approve provider.")
      );
    } finally {
      setActionLoading("");
    }
  };

  // Open rejection form
  const openRejectForm = (provider) => {
    setRejectProviderId(provider._id);
    setRejectionReason("");
    setActionError("");
  };

  // Reject provider
  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      setActionError(t.reasonRequired);
      return;
    }

    if (rejectionReason.trim().length > 500) {
      setActionError(
        isSinhala
          ? "හේතුව අකුරු 500කට වඩා වැඩි විය නොහැක."
          : "Rejection reason cannot exceed 500 characters."
      );
      return;
    }

    try {
      setActionLoading(rejectProviderId);
      setActionError("");
      setActionMessage("");

      await axios.patch(
        `${API_URL}/admin/providers/${rejectProviderId}/reject`,
        {
          reason: rejectionReason.trim(),
        },
        getAuthConfig()
      );

      setRejectProviderId("");
      setRejectionReason("");
      setActionMessage(t.rejected);

      await fetchPendingProviders();
    } catch (err) {
      console.error("Reject provider error:", err);

      setActionError(
        err.response?.data?.message ||
          (isSinhala
            ? "Provider ප්‍රතික්ෂේප කිරීමට නොහැකි විය."
            : "Unable to reject provider.")
      );
    } finally {
      setActionLoading("");
    }
  };

  const renderDocumentButton = (
    provider,
    documentType,
    title,
    available,
    index
  ) => (
    <button
      type="button"
      className="provider-document-btn"
      key={`${documentType}-${index ?? "single"}`}
      disabled={!available || previewLoading}
      onClick={() =>
        openDocument(provider, documentType, title, index)
      }
    >
      {documentType === "garageImage" ? (
        <Image size={17} />
      ) : (
        <FileText size={17} />
      )}

      <span>{title}</span>

      <Eye size={16} />
    </button>
  );

  return (
    <DashboardLayout role="admin" pageTitle={t.title}>
      <div className="admin-verification-page">
        <div className="verification-heading">
          <div>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>

          <button
            className="verification-refresh-btn"
            onClick={fetchPendingProviders}
            disabled={loading}
          >
            <RefreshCw size={17} />
            {t.refresh}
          </button>
        </div>

        <div className="verification-count-card">
          <div className="verification-count-icon">
            <Clock size={23} />
          </div>

          <div>
            <span>{t.pending}</span>
            <h2>{providers.length}</h2>
          </div>
        </div>

        {actionMessage && (
          <div className="verification-success">
            <CheckCircle size={18} />
            {actionMessage}
          </div>
        )}

        {actionError && !rejectProviderId && (
          <div className="verification-error">
            <AlertCircle size={18} />
            {actionError}
          </div>
        )}

        {loading ? (
          <div className="verification-message">
            <RefreshCw className="verification-spinner" size={25} />
            <p>{t.loading}</p>
          </div>
        ) : error ? (
          <div className="verification-error">{error}</div>
        ) : providers.length === 0 ? (
          <div className="verification-empty">
            <FileCheck size={42} />
            <h3>{t.empty}</h3>
          </div>
        ) : (
          <div className="provider-application-list">
            {providers.map((provider) => {
              const docs = provider.documents || {};
              const garageImages = provider.garageImages || [];

              return (
                <div
                  className="provider-application-card"
                  key={provider._id}
                >
                  <div className="provider-application-top">
                    <div>
                      <h3>
                        {provider.businessName || provider.name}
                      </h3>
                      <p>{provider.name}</p>
                    </div>

                    <span className="provider-pending-badge">
                      <Clock size={14} />
                      Pending
                    </span>
                  </div>

                  <div className="provider-application-details">
                    <div>
                      <Phone size={16} />
                      <span>{provider.phone || "-"}</span>
                    </div>

                    <div>
                      <Mail size={16} />
                      <span>{provider.email || "-"}</span>
                    </div>

                    <div>
                      <MapPin size={16} />
                      <span>
                        {provider.businessAddress || "-"}
                      </span>
                    </div>

                    <div>
                      <Clock size={16} />
                      <span>
                        {t.submitted}: {formatDate(provider.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="provider-document-section">
                    <h4>
                      <FileCheck size={18} />
                      {t.documents}
                    </h4>

                    <div className="provider-document-list">
                      {renderDocumentButton(
                        provider,
                        "nicFront",
                        t.nicFront,
                        Boolean(docs.nicFront)
                      )}

                      {renderDocumentButton(
                        provider,
                        "nicBack",
                        t.nicBack,
                        Boolean(docs.nicBack)
                      )}

                      {renderDocumentButton(
                        provider,
                        "businessDocument",
                        t.businessDocument,
                        Boolean(docs.businessDocument)
                      )}

                      {garageImages.map((photo, index) =>
                        renderDocumentButton(
                          provider,
                          "garageImage",
                          `${t.garageImages} ${index + 1}`,
                          Boolean(photo),
                          index
                        )
                      )}
                    </div>
                  </div>

                  <div className="provider-application-actions">
                    <button
                      type="button"
                      className="provider-approve-btn"
                      onClick={() => handleApprove(provider)}
                      disabled={actionLoading === provider._id}
                    >
                      {actionLoading === provider._id ? (
                        <LoaderCircle className="verification-spinner" size={17} />
                      ) : (
                        <CheckCircle size={17} />
                      )}
                      {t.approve}
                    </button>

                    <button
                      type="button"
                      className="provider-reject-btn"
                      onClick={() => openRejectForm(provider)}
                      disabled={Boolean(actionLoading)}
                    >
                      <XCircle size={17} />
                      {t.reject}
                    </button>
                  </div>

                  {rejectProviderId === provider._id && (
                    <div className="provider-rejection-form">
                      <h4>{t.rejectTitle}</h4>

                      <textarea
                        value={rejectionReason}
                        onChange={(e) =>
                          setRejectionReason(e.target.value)
                        }
                        placeholder={t.rejectPlaceholder}
                        maxLength={500}
                        rows={4}
                      />

                      <div className="rejection-character-count">
                        {rejectionReason.length}/500
                      </div>

                      {actionError && (
                        <div className="verification-error">
                          {actionError}
                        </div>
                      )}

                      <div className="rejection-form-actions">
                        <button
                          type="button"
                          className="provider-cancel-btn"
                          onClick={() => {
                            setRejectProviderId("");
                            setRejectionReason("");
                            setActionError("");
                          }}
                        >
                          {t.cancel}
                        </button>

                        <button
                          type="button"
                          className="provider-reject-btn"
                          onClick={handleReject}
                          disabled={Boolean(actionLoading)}
                        >
                          {actionLoading === provider._id ? (
                            <LoaderCircle
                              className="verification-spinner"
                              size={17}
                            />
                          ) : (
                            <XCircle size={17} />
                          )}
                          {t.confirmReject}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Document Preview Modal */}
      {(preview || previewLoading) && (
        <div
          className="provider-document-modal-overlay"
          onClick={closePreview}
        >
          <div
            className="provider-document-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="provider-document-modal-header">
              <h3>
                {preview?.title ||
                  (isSinhala
                    ? "ලේඛනය ලබාගනිමින්..."
                    : "Loading document...")}
              </h3>

              <button
                type="button"
                onClick={closePreview}
                aria-label={t.close}
              >
                <X size={21} />
              </button>
            </div>

            <div className="provider-document-modal-content">
              {previewLoading ? (
                <div className="verification-message">
                  <LoaderCircle
                    className="verification-spinner"
                    size={30}
                  />
                  <p>{t.loading}</p>
                </div>
              ) : preview?.contentType?.includes("pdf") ? (
                <iframe
                  src={preview.url}
                  title={preview.title}
                  className="provider-document-pdf"
                />
              ) : preview?.contentType?.startsWith("image/") ? (
                <img
                  src={preview.url}
                  alt={preview.title}
                  className="provider-document-image"
                />
              ) : (
                <p>{t.previewError}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminProviderVerifications;
