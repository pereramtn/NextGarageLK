
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";

import {
  Wallet,
  Receipt,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  Upload,
  X,
  CreditCard,
  FileText,
  CalendarDays,
  LoaderCircle,
  Wrench,
  Banknote,
  ArrowLeft
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./ProviderCommissionPayments.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const POLL_INTERVAL = 3000;
const MAX_POLL_ATTEMPTS = 30;

function ProviderCommissionPayments() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isSinhala = localStorage.getItem("nextgarage_language") === "si";

  const [loading, setLoading] = useState(true);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [payhereLoading, setPayhereLoading] = useState(false);
  const [activePayhereTarget, setActivePayhereTarget] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [invoices, setInvoices] = useState([]);
  const [services, setServices] = useState([]);

  const [summary, setSummary] = useState({
    totalInvoices: 0,
    totalCommission: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    overdueInvoices: 0
  });

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceDetails, setInvoiceDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentProof, setPaymentProof] = useState(null);

  const [payhereStatus, setPayhereStatus] = useState("idle");
  const [payherePayment, setPayherePayment] = useState(null);
  const [polling, setPolling] = useState(false);

  const pollingTimerRef = useRef(null);
  const pollingActiveRef = useRef(false);

  const returnPaymentId =
    searchParams.get("payment_id") ||
    searchParams.get("paymentId") ||
    "";

  const returnType = searchParams.get("payhere");

  const isPayHereReturn =
    returnType === "return" ||
    returnType === "cancel" ||
    Boolean(returnPaymentId);

  const isPayHereCancel = returnType === "cancel";

  // ---------------------------------------
  // COMMON HELPERS
  // ---------------------------------------

  const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

  const getAuthConfig = () => ({
    headers: {
      Authorization: `Bearer ${getToken()}`
    }
  });

  const handleAuthError = (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("nextgarage_token");
      sessionStorage.removeItem("nextgarage_token");
      navigate("/login?role=provider");
      return true;
    }

    return false;
  };

  const getResponseData = (response) => {
    let data = response?.data ?? response;

    if (
      data?.data &&
      typeof data.data === "object" &&
      !Array.isArray(data.data)
    ) {
      data = data.data;
    }

    return data;
  };

  const formatCurrency = (amount) =>
    `Rs. ${Number(amount || 0).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  const formatDate = (date) => {
    if (!date) return "-";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "-";

    return parsed.toLocaleDateString(
      isSinhala ? "si-LK" : "en-GB",
      {
        year: "numeric",
        month: "short",
        day: "numeric"
      }
    );
  };

  const getInvoiceIdFromService = (service) => {
    if (service?.invoice && typeof service.invoice === "object") {
      return service.invoice._id || service.invoice.id || "";
    }

    return service?.invoiceId || service?.invoice || "";
  };

  const getServiceCommission = (service) =>
    Number(
      service?.commissionAmount ??
      service?.commission ??
      service?.amount ??
      0
    );

  const getServicePaid = (service) =>
    Number(service?.paidAmount || 0);

  const getServiceOutstanding = (service) => {
    if (service?.outstandingAmount !== undefined) {
      return Math.max(0, Number(service.outstandingAmount || 0));
    }

    return Math.max(
      0,
      getServiceCommission(service) - getServicePaid(service)
    );
  };

  const getBookingNumber = (service) =>
    service?.booking?.bookingNumber ||
    service?.bookingNumber ||
    "-";

  const getServiceName = (service) =>
    service?.serviceName ||
    service?.booking?.service?.name ||
    service?.booking?.serviceName ||
    service?.service?.name ||
    service?.name ||
    (isSinhala ? "සේවාව" : "Service");

  const getInvoiceStatus = (invoice) =>
    String(invoice?.status || "").toLowerCase();

  const getServiceStatus = (service) => {
    if (getServiceOutstanding(service) <= 0) return "paid";

    return String(
      service?.status ||
      service?.paymentStatus ||
      service?.invoice?.status ||
      "unbilled"
    ).toLowerCase();
  };

  const getStatusLabel = (status) => {
    const labels = {
      unpaid: isSinhala ? "ගෙවා නැත" : "Unpaid",
      unbilled: isSinhala ? "Invoice කර නැත" : "Not Invoiced",
      invoiced: isSinhala ? "Invoice කර ඇත" : "Invoiced",
      payment_submitted: isSinhala
        ? "තහවුරු කිරීමට යවා ඇත"
        : "Payment Submitted",
      partially_paid: isSinhala
        ? "අර්ධ වශයෙන් ගෙවා ඇත"
        : "Partially Paid",
      paid: isSinhala ? "ගෙවා අවසන්" : "Paid",
      overdue: isSinhala ? "කල් ඉකුත් වී ඇත" : "Overdue",
      rejected: isSinhala ? "ප්‍රතික්ෂේප කර ඇත" : "Rejected",
      pending: isSinhala ? "පරීක්ෂා කරමින්" : "Pending",
      approved: isSinhala ? "අනුමතයි" : "Approved"
    };

    return labels[String(status || "").toLowerCase()] || status || "-";
  };

  // ---------------------------------------
  // SUMMARY
  // ---------------------------------------

  const calculateInvoiceSummary = (list, serverSummary = {}) => ({
    totalInvoices: Number(
      serverSummary.totalInvoices ?? list.length
    ),
    totalCommission: Number(
      serverSummary.totalCommission ??
      list.reduce(
        (sum, item) => sum + Number(item.totalCommission || 0),
        0
      )
    ),
    totalPaid: Number(
      serverSummary.totalPaid ??
      list.reduce(
        (sum, item) => sum + Number(item.paidAmount || 0),
        0
      )
    ),
    totalOutstanding: Number(
      serverSummary.totalOutstanding ??
      list.reduce(
        (sum, item) =>
          sum + Number(
            item.outstandingAmount ??
            Math.max(
              0,
              Number(item.totalCommission || 0) -
              Number(item.paidAmount || 0)
            )
          ),
        0
      )
    ),
    overdueInvoices: Number(
      serverSummary.overdueInvoices ??
      list.filter(
        (item) => getInvoiceStatus(item) === "overdue"
      ).length
    )
  });

  // ---------------------------------------
  // LOAD INVOICES
  // ---------------------------------------

  const loadInvoices = useCallback(async (showLoader = true) => {
    if (!getToken()) {
      navigate("/login?role=provider");
      return;
    }

    if (showLoader) setLoading(true);

    try {
      const response = await axios.get(
        `${API_URL}/provider/commission/invoices`,
        getAuthConfig()
      );

      const data = getResponseData(response);

      const invoiceList = Array.isArray(data?.invoices)
        ? data.invoices
        : [];

      const invoiceSummary = calculateInvoiceSummary(
        invoiceList,
        data?.summary || {}
      );

      setInvoices(invoiceList);

      setSummary((previous) => ({
        ...previous,
        totalInvoices: invoiceSummary.totalInvoices,
        overdueInvoices: invoiceSummary.overdueInvoices,

        // Fallback until service summary is loaded.
        totalCommission:
          previous.totalCommission || invoiceSummary.totalCommission,
        totalPaid:
          previous.totalPaid || invoiceSummary.totalPaid,
        totalOutstanding:
          previous.totalOutstanding || invoiceSummary.totalOutstanding
      }));

      setError("");
    } catch (err) {
      console.error("Commission invoices error:", err);

      if (handleAuthError(err)) return;

      setError(
        err.response?.data?.message ||
        (isSinhala
          ? "කොමිස් තොරතුරු ලබාගැනීමට නොහැකි විය."
          : "Unable to load commission information.")
      );
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [navigate, isSinhala]);

  // ---------------------------------------
  // LOAD SERVICES
  // ---------------------------------------

  const loadServices = useCallback(async () => {
    setServicesLoading(true);

    try {
      const response = await axios.get(
        `${API_URL}/provider/commission/services`,
        getAuthConfig()
      );

      const data = getResponseData(response);

      const serviceList = Array.isArray(data?.services)
        ? data.services
        : [];

      const serviceSummary = data?.summary || {};

      const calculatedCommission = serviceList.reduce(
        (sum, item) => sum + getServiceCommission(item),
        0
      );

      const calculatedPaid = serviceList.reduce(
        (sum, item) => sum + getServicePaid(item),
        0
      );

      const calculatedOutstanding = serviceList.reduce(
        (sum, item) => sum + getServiceOutstanding(item),
        0
      );

      setServices(serviceList);

      setSummary((previous) => ({
        ...previous,
        totalCommission: Number(
          serviceSummary.totalCommission ?? calculatedCommission
        ),
        totalPaid: Number(
          serviceSummary.totalPaid ?? calculatedPaid
        ),
        totalOutstanding: Number(
          serviceSummary.totalOutstanding ?? calculatedOutstanding
        )
      }));
    } catch (err) {
      console.error("Commission services error:", err);

      if (handleAuthError(err)) return;

      setServices([]);
    } finally {
      setServicesLoading(false);
    }
  }, [navigate]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadInvoices(false),
      loadServices()
    ]);
  }, [loadInvoices, loadServices]);

  // ---------------------------------------
  // INVOICE DETAILS
  // ---------------------------------------

  const openInvoiceDetails = async (invoice) => {
    setSelectedInvoice(invoice);
    setInvoiceDetails(null);
    setDetailsLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await axios.get(
        `${API_URL}/provider/commission/invoices/${invoice._id}`,
        getAuthConfig()
      );

      setInvoiceDetails(getResponseData(response));
    } catch (err) {
      console.error("Invoice details error:", err);

      if (handleAuthError(err)) return;

      setError(
        err.response?.data?.message ||
        (isSinhala
          ? "Invoice විස්තර ලබාගැනීමට නොහැකි විය."
          : "Unable to load invoice details.")
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const refreshInvoiceDetails = async (invoiceId) => {
    const [detailsResponse] = await Promise.all([
      axios.get(
        `${API_URL}/provider/commission/invoices/${invoiceId}`,
        getAuthConfig()
      ),
      loadInvoices(false),
      loadServices()
    ]);

    const data = getResponseData(detailsResponse);

    setInvoiceDetails(data);
    setSelectedInvoice(data.invoice || selectedInvoice);
  };

  const closeInvoiceDetails = () => {
    setSelectedInvoice(null);
    setInvoiceDetails(null);

    setPaymentAmount("");
    setPaymentMethod("bank_transfer");
    setPaymentReference("");
    setPaymentProof(null);

    setError("");
    setMessage("");
  };

  // ---------------------------------------
  // BANK TRANSFER PAYMENT
  // ---------------------------------------

  const submitPayment = async (event) => {
    event.preventDefault();

    if (!selectedInvoice || submitting) return;

    if (!paymentProof) {
      setError(
        isSinhala
          ? "කරුණාකර ගෙවීම් සාක්ෂිය Upload කරන්න."
          : "Please upload your payment proof."
      );
      return;
    }

    const amount = Number(paymentAmount);

    const outstanding = Number(
      invoiceDetails?.invoice?.outstandingAmount || 0
    );

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > outstanding
    ) {
      setError(
        isSinhala
          ? "නිවැරදි ගෙවීම් මුදලක් ඇතුළත් කරන්න."
          : "Enter a valid payment amount."
      );
      return;
    }

    if (!paymentReference.trim()) {
      setError(
        isSinhala
          ? "Payment Reference ඇතුළත් කරන්න."
          : "Enter your payment reference."
      );
      return;
    }

    const formData = new FormData();

    formData.append("amount", amount.toFixed(2));
    formData.append("paymentMethod", paymentMethod);
    formData.append("paymentReference", paymentReference.trim());
    formData.append("paymentProof", paymentProof);

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const response = await axios.post(
        `${API_URL}/provider/commission/invoices/${selectedInvoice._id}/payment`,
        formData,
        getAuthConfig()
      );

      setMessage(
        response.data?.message ||
        (isSinhala
          ? "ගෙවීම් සාක්ෂිය සාර්ථකව යවන ලදී."
          : "Payment proof submitted successfully.")
      );

      setPaymentAmount("");
      setPaymentReference("");
      setPaymentProof(null);

      await refreshInvoiceDetails(selectedInvoice._id);
    } catch (err) {
      console.error("Bank payment error:", err);

      if (handleAuthError(err)) return;

      setError(
        err.response?.data?.message ||
        (isSinhala
          ? "ගෙවීම් සාක්ෂිය යැවීමට නොහැකි විය."
          : "Unable to submit payment proof.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------------------------------
  // PAYHERE CHECKOUT - CITY REMOVED
  // ---------------------------------------

  const payWithPayHere = async ({
    invoiceId,
    paymentScope = "invoice",
    commissionId = null,
    targetKey = ""
  }) => {
    if (!invoiceId || payhereLoading) return;

    setPayhereLoading(true);
    setActivePayhereTarget(targetKey);
    setError("");
    setMessage("");

    try {
      const requestBody = {
        paymentScope
      };

      if (paymentScope === "service") {
        requestBody.commissionId = commissionId;
      }

      const response = await axios.post(
        `${API_URL}/provider/commission/invoices/${invoiceId}/payhere`,
        requestBody,
        getAuthConfig()
      );

      const checkout = getResponseData(response);

      const actionUrl = checkout?.actionUrl;
      const formData = checkout?.formData;

      if (
        !actionUrl ||
        !formData ||
        typeof formData !== "object"
      ) {
        console.error("Invalid PayHere response:", response.data);

        throw new Error(
          checkout?.message ||
          "Invalid PayHere checkout response."
        );
      }

      const form = document.createElement("form");

      form.method = "POST";
      form.action = actionUrl;
      form.style.display = "none";

      Object.entries(formData).forEach(([key, value]) => {
        if (value === undefined || value === null) return;

        const input = document.createElement("input");

        input.type = "hidden";
        input.name = key;
        input.value = String(value);

        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
    } catch (err) {
      console.error("PayHere checkout error:", err);

      if (handleAuthError(err)) return;

      setError(
        err.response?.data?.message ||
        err.message ||
        (isSinhala
          ? "PayHere ගෙවීම් පිටුව විවෘත කිරීමට නොහැකි විය."
          : "Unable to start PayHere checkout.")
      );

      setPayhereLoading(false);
      setActivePayhereTarget("");
    }
  };

  const startInvoicePayHere = (invoice) => {
    if (!invoice?._id) return;

    payWithPayHere({
      invoiceId: invoice._id,
      paymentScope: "invoice",
      targetKey: `invoice-${invoice._id}`
    });
  };

  const startServicePayHere = (service) => {
    const invoiceId = getInvoiceIdFromService(service);
    const commissionId = service._id;

    if (!invoiceId || !commissionId) {
      setError(
        isSinhala
          ? "මෙම සේවාවට අදාළ Invoice හෝ Commission තොරතුරු සොයාගත නොහැක."
          : "Invoice or commission information is missing."
      );
      return;
    }

    payWithPayHere({
      invoiceId,
      paymentScope: "service",
      commissionId,
      targetKey: `service-${commissionId}`
    });
  };

  // ---------------------------------------
  // PAYHERE POLLING
  // ---------------------------------------

  const stopPolling = useCallback(() => {
    pollingActiveRef.current = false;

    if (pollingTimerRef.current) {
      clearTimeout(pollingTimerRef.current);
      pollingTimerRef.current = null;
    }

    setPolling(false);
  }, []);

  const refreshAfterPayHere = useCallback(async () => {
    await refreshAll();

    if (selectedInvoice?._id) {
      try {
        await refreshInvoiceDetails(selectedInvoice._id);
      } catch (err) {
        console.error("Invoice refresh error:", err);
      }
    }
  }, [refreshAll, selectedInvoice?._id]);

  const pollPayHereStatus = useCallback(async (paymentId) => {
    if (!paymentId) return;

    stopPolling();

    pollingActiveRef.current = true;
    setPolling(true);
    setPayhereStatus("checking");
    setPayherePayment(null);
    setError("");
    setMessage("");

    let attempts = 0;

    const checkStatus = async () => {
      if (!pollingActiveRef.current) return;

      attempts += 1;

      try {
        const response = await axios.get(
          `${API_URL}/provider/commission/payments/${paymentId}/status`,
          getAuthConfig()
        );

        const data = getResponseData(response);

        const payment =
          data?.payment ||
          data?.data?.payment ||
          data?.data ||
          data;

        setPayherePayment(payment);

        const status = String(
          payment?.status || ""
        ).toLowerCase();

        const gatewayStatus = Number(payment?.gatewayStatus);

        if (status === "approved" || gatewayStatus === 2) {
          stopPolling();
          setPayhereStatus("success");

          setMessage(
            isSinhala
              ? "PayHere ගෙවීම සාර්ථකයි! ඔබගේ කොමිස් ගෙවීම යාවත්කාලීන කරන ලදී."
              : "PayHere payment successful! Your commission payment has been updated."
          );

          await refreshAfterPayHere();
          return;
        }

        if (
          status === "rejected" ||
          gatewayStatus === -1 ||
          gatewayStatus === -2
        ) {
          stopPolling();
          setPayhereStatus("failed");

          setError(
            isSinhala
              ? "PayHere ගෙවීම අසාර්ථක විය. නැවත උත්සාහ කරන්න."
              : "PayHere payment failed or was cancelled. Please try again."
          );

          await refreshAfterPayHere();
          return;
        }

        if (gatewayStatus === -3) {
          stopPolling();
          setPayhereStatus("review");

          setMessage(
            isSinhala
              ? "මෙම ගෙවීම සඳහා අමතර පරීක්ෂාවක් අවශ්‍යයි."
              : "This payment requires additional admin review."
          );

          await refreshAfterPayHere();
          return;
        }

        if (attempts >= MAX_POLL_ATTEMPTS) {
          stopPolling();
          setPayhereStatus("pending");

          setMessage(
            isSinhala
              ? "ගෙවීම තවම තහවුරු වී නැත. පසුව Refresh කර පරීක්ෂා කරන්න."
              : "Payment is still awaiting confirmation. Please refresh later."
          );

          await refreshAfterPayHere();
          return;
        }

        pollingTimerRef.current = setTimeout(
          checkStatus,
          POLL_INTERVAL
        );
      } catch (err) {
        console.error("PayHere status error:", err);

        if (attempts >= MAX_POLL_ATTEMPTS) {
          stopPolling();
          setPayhereStatus("pending");

          setMessage(
            isSinhala
              ? "ගෙවීම් තත්ත්වය ලබාගැනීමට නොහැකි විය. පසුව නැවත උත්සාහ කරන්න."
              : "Unable to confirm payment status. Please try again later."
          );

          return;
        }

        pollingTimerRef.current = setTimeout(
          checkStatus,
          POLL_INTERVAL
        );
      }
    };

    checkStatus();
  }, [stopPolling, refreshAfterPayHere, isSinhala]);

  // ---------------------------------------
  // INITIAL LOAD
  // ---------------------------------------

  useEffect(() => {
    loadInvoices();
    loadServices();
  }, [loadInvoices, loadServices]);

  // ---------------------------------------
  // PAYHERE RETURN
  // ---------------------------------------

  useEffect(() => {
    if (!isPayHereReturn) return;

    if (isPayHereCancel) {
      setPayhereStatus("failed");
      setError(
        isSinhala
          ? "ඔබ PayHere ගෙවීම අවලංගු කර ඇත."
          : "You cancelled the PayHere payment."
      );
      return;
    }

    if (returnPaymentId) {
      pollPayHereStatus(returnPaymentId);
    } else {
      setPayhereStatus("pending");
      setMessage(
        isSinhala
          ? "Payment ID එක නොමැත. පසුව Refresh කර පරීක්ෂා කරන්න."
          : "Payment ID is missing. Please refresh and check again."
      );
    }

    return () => stopPolling();
  }, [
    isPayHereReturn,
    isPayHereCancel,
    returnPaymentId,
    pollPayHereStatus,
    stopPolling,
    isSinhala
  ]);

  useEffect(() => {
    return () => {
      pollingActiveRef.current = false;

      if (pollingTimerRef.current) {
        clearTimeout(pollingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleFocus = () => {
      if (!isPayHereReturn) refreshAll();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
    };
  }, [isPayHereReturn, refreshAll]);

  const clearPayHereReturn = () => {
    stopPolling();
    setSearchParams({});
    setPayhereStatus("idle");
    setPayherePayment(null);
    setError("");
    setMessage("");
    refreshAll();
  };

  // ---------------------------------------
  // PAYMENT CONDITIONS
  // ---------------------------------------

  const hasPendingPayment = Boolean(
    invoiceDetails?.payments?.some(
      (payment) =>
        String(payment.status || "").toLowerCase() === "pending"
    )
  );

  const canPayInvoice = (invoice) => {
    if (!invoice) return false;

    const status = getInvoiceStatus(invoice);

    return (
      [
        "unpaid",
        "invoiced",
        "partially_paid",
        "overdue",
        "rejected"
      ].includes(status) &&
      Number(invoice.outstandingAmount) > 0
    );
  };

  const hasInvoicePendingPayment = (invoiceId) => {
    const invoice = invoices.find(
      (item) => String(item._id) === String(invoiceId)
    );

    if (getInvoiceStatus(invoice) === "payment_submitted") {
      return true;
    }

    if (
      String(invoiceDetails?.invoice?._id) === String(invoiceId) &&
      hasPendingPayment
    ) {
      return true;
    }

    return false;
  };

  const canPayService = (service) => {
    const invoiceId = getInvoiceIdFromService(service);
    const status = getServiceStatus(service);

    const backendAllowsPayment =
      service.paymentAvailable === true;

    const statusAllowsPayment = [
      "invoiced",
      "partially_paid",
      "unpaid",
      "overdue",
      "rejected"
    ].includes(status);

    return (
      Boolean(invoiceId) &&
      getServiceOutstanding(service) > 0 &&
      !hasInvoicePendingPayment(invoiceId) &&
      (backendAllowsPayment || statusAllowsPayment)
    );
  };

  // ---------------------------------------
  // SUMMARY CARDS
  // ---------------------------------------

  const summaryCards = [
    {
      title: isSinhala ? "මුළු කොමිස් මුදල" : "Total Commission",
      value: formatCurrency(summary.totalCommission),
      icon: Receipt,
      className: "commission-total"
    },
    {
      title: isSinhala ? "ගෙවා ඇති මුදල" : "Total Paid",
      value: formatCurrency(summary.totalPaid),
      icon: CheckCircle2,
      className: "commission-paid"
    },
    {
      title: isSinhala ? "ගෙවීමට ඇති මුදල" : "Outstanding",
      value: formatCurrency(summary.totalOutstanding),
      icon: Wallet,
      className: "commission-outstanding"
    },
    {
      title: isSinhala ? "කල් ඉකුත් වූ Invoices" : "Overdue Invoices",
      value: summary.overdueInvoices,
      icon: AlertCircle,
      className: "commission-overdue"
    }
  ];

  // ---------------------------------------
  // RENDER
  // ---------------------------------------

  return (
    <DashboardLayout role="provider" pageTitle="Commission Payments">
      <div className="provider-commission-page">

        {/* PAYHERE RETURN STATUS */}
        {isPayHereReturn && (
          <section className="commission-payment-form payhere-return-panel">
            <div className="commission-form-heading">
              <h2>
                <CreditCard size={22} />
                {isSinhala
                  ? "PayHere ගෙවීම් තත්ත්වය"
                  : "PayHere Payment Status"}
              </h2>

              <p>
                {isSinhala
                  ? "ඔබගේ ගෙවීමේ තත්ත්වය අපගේ පද්ධතියෙන් තහවුරු කරමින් පවතී."
                  : "We are checking your payment confirmation from our server."}
              </p>
            </div>

            {payhereStatus === "checking" && (
              <div className="commission-loading">
                <LoaderCircle size={36} className="commission-spin" />
                <h3>
                  {isSinhala
                    ? "ගෙවීම තහවුරු කරමින්..."
                    : "Verifying your payment..."}
                </h3>
                <p>
                  {isSinhala
                    ? "කරුණාකර මොහොතක් රැඳී සිටින්න."
                    : "Please wait while we verify your transaction."}
                </p>
              </div>
            )}

            {payhereStatus === "success" && (
              <div className="commission-alert success">
                <CheckCircle2 size={22} />
                <div>
                  <strong>
                    {isSinhala ? "ගෙවීම සාර්ථකයි!" : "Payment Successful!"}
                  </strong>
                  <p>{message}</p>
                </div>
              </div>
            )}

            {payhereStatus === "failed" && (
              <div className="commission-alert error">
                <AlertCircle size={22} />
                <div>
                  <strong>
                    {isSinhala ? "ගෙවීම අසාර්ථකයි" : "Payment Failed"}
                  </strong>
                  <p>{error}</p>
                </div>
              </div>
            )}

            {(payhereStatus === "pending" ||
              payhereStatus === "review") && (
              <div className="commission-pending-notice">
                <Clock size={20} />
                <span>{message}</span>
              </div>
            )}

            {payherePayment && (
              <div className="commission-detail-grid">
                <div>
                  <span>{isSinhala ? "ගෙවීම් මුදල" : "Payment Amount"}</span>
                  <strong>{formatCurrency(payherePayment.amount)}</strong>
                </div>

                <div>
                  <span>{isSinhala ? "ගෙවීම් තත්ත්වය" : "Payment Status"}</span>
                  <strong>{getStatusLabel(payherePayment.status)}</strong>
                </div>

                <div>
                  <span>Payment ID</span>
                  <strong>{payherePayment._id || returnPaymentId}</strong>
                </div>

                <div>
                  <span>Payment Method</span>
                  <strong>PayHere</strong>
                </div>
              </div>
            )}

            <div className="commission-return-actions">
              {(payhereStatus === "pending" ||
                payhereStatus === "failed") && (
                <button
                  type="button"
                  className="commission-view-btn"
                  onClick={() => {
                    if (returnPaymentId) {
                      pollPayHereStatus(returnPaymentId);
                    } else {
                      refreshAll();
                    }
                  }}
                  disabled={polling}
                >
                  {polling
                    ? <LoaderCircle size={16} className="commission-spin" />
                    : <RefreshCw size={16} />}
                  {isSinhala ? "නැවත පරීක්ෂා කරන්න" : "Check Again"}
                </button>
              )}

              <button
                type="button"
                className="commission-view-btn"
                onClick={clearPayHereReturn}
              >
                <ArrowLeft size={16} />
                {isSinhala ? "Invoices වෙත ආපසු" : "Back to Invoices"}
              </button>
            </div>
          </section>
        )}

        {/* HEADER */}
        <div className="commission-page-header">
          <div>
            <span className="commission-eyebrow">
              {isSinhala ? "ගිණුම් කළමනාකරණය" : "ACCOUNT MANAGEMENT"}
            </span>

            <h1>
              {isSinhala ? "කොමිස් ගෙවීම්" : "Commission Payments"}
            </h1>

            <p>
              {isSinhala
                ? "ඔබගේ කොමිස් Invoices, සේවා අනුව කොමිස් සහ ගෙවීම් කළමනාකරණය කරන්න."
                : "Manage your commission invoices, service-wise balances and payments."}
            </p>
          </div>

          <button
            type="button"
            className="commission-refresh-btn"
            onClick={refreshAll}
            disabled={loading || servicesLoading}
          >
            {loading || servicesLoading
              ? <LoaderCircle size={17} className="commission-spin" />
              : <RefreshCw size={17} />}
            Refresh
          </button>
        </div>

        {error && !selectedInvoice && !isPayHereReturn && (
          <div className="commission-alert error">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        {message && !selectedInvoice && !isPayHereReturn && (
          <div className="commission-alert success">
            <CheckCircle2 size={19} />
            {message}
          </div>
        )}

        {/* SUMMARY CARDS */}
        <div className="commission-summary-grid">
          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                className={`commission-summary-card ${card.className}`}
                key={card.title}
              >
                <div className="commission-summary-icon">
                  <Icon size={23} />
                </div>

                <div>
                  <p>{card.title}</p>
                  <h3>{card.value}</h3>
                </div>
              </div>
            );
          })}
        </div>

        {/* SERVICE-WISE COMMISSIONS */}
        <section className="commission-invoices-section">
          <div className="commission-section-heading">
            <div>
              <h2>
                <Wrench size={19} />
                {isSinhala ? "සේවා අනුව කොමිස්" : "Service-wise Commissions"}
              </h2>

              <p>
                {isSinhala
                  ? "එක් එක් Booking එකේ කොමිස් සහ ගෙවීමට ඇති මුදල."
                  : "View commission balances for each completed service."}
              </p>
            </div>

            <span className="commission-invoice-count">
              {services.length} {isSinhala ? "සේවා" : "Services"}
            </span>
          </div>

          {servicesLoading ? (
            <div className="commission-loading">
              <LoaderCircle className="commission-spin" size={32} />
              <p>
                {isSinhala
                  ? "සේවා කොමිස් ලබාගනිමින්..."
                  : "Loading service commissions..."}
              </p>
            </div>
          ) : services.length === 0 ? (
            <div className="commission-empty">
              <Wrench size={40} />
              <h3>
                {isSinhala ? "සේවා කොමිස් නොමැත" : "No Service Commissions"}
              </h3>
              <p>
                {isSinhala
                  ? "ඔබගේ සේවා කොමිස් මෙහි පෙන්වනු ඇත."
                  : "Your service commissions will appear here."}
              </p>
            </div>
          ) : (
            <div className="commission-table-wrapper">
              <table className="commission-table">
                <thead>
                  <tr>
                    <th>{isSinhala ? "Booking අංකය" : "Booking Number"}</th>
                    <th>{isSinhala ? "සේවාව" : "Service"}</th>
                    <th>{isSinhala ? "කොමිස්" : "Commission"}</th>
                    <th>{isSinhala ? "ගෙවා ඇති" : "Paid"}</th>
                    <th>{isSinhala ? "ඉතිරිය" : "Outstanding"}</th>
                    <th>{isSinhala ? "තත්ත්වය" : "Status"}</th>
                    <th>{isSinhala ? "ගෙවීම" : "Payment"}</th>
                  </tr>
                </thead>

                <tbody>
                  {services.map((service) => {
                    const outstanding = getServiceOutstanding(service);
                    const paid = getServicePaid(service);
                    const commission = getServiceCommission(service);
                    const status = getServiceStatus(service);
                    const invoiceId = getInvoiceIdFromService(service);
                    const pending = invoiceId
                      ? hasInvoicePendingPayment(invoiceId)
                      : false;

                    return (
                      <tr key={service._id}>
                        <td className="commission-invoice-number">
                          {getBookingNumber(service)}
                        </td>

                        <td>{getServiceName(service)}</td>

                        <td>{formatCurrency(commission)}</td>

                        <td className="commission-paid-value">
                          {formatCurrency(paid)}
                        </td>

                        <td className="commission-outstanding-value">
                          {formatCurrency(outstanding)}
                        </td>

                        <td>
                          <span className={`commission-status status-${status}`}>
                            {getStatusLabel(status)}
                          </span>
                        </td>

                        <td>
                          {status === "paid" ? (
                            <span className="commission-status status-paid">
                              {isSinhala ? "ගෙවා අවසන්" : "Paid"}
                            </span>
                          ) : status === "unbilled" || !invoiceId ? (
                            <span className="commission-status status-unpaid">
                              {isSinhala ? "Invoice කර නැත" : "Not Invoiced"}
                            </span>
                          ) : pending ? (
                            <span className="commission-status status-pending">
                              Pending
                            </span>
                          ) : canPayService(service) ? (
                            <button
                              type="button"
                              className="commission-view-btn"
                              disabled={payhereLoading}
                              onClick={() => startServicePayHere(service)}
                            >
                              {activePayhereTarget === `service-${service._id}`
                                ? <LoaderCircle size={15} className="commission-spin" />
                                : <CreditCard size={15} />}
                              PayHere
                            </button>
                          ) : (
                            <span>-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p className="commission-service-note">
            <AlertCircle size={15} />
            {isSinhala
              ? "Service-level PayHere ගෙවීම් සඳහා එම සේවාවට අදාළ සම්පූර්ණ ඉතිරි කොමිස් මුදල අය කෙරේ."
              : "Service-level PayHere payments charge the full outstanding commission for that service."}
          </p>
        </section>

        {/* INVOICES */}
        <section className="commission-invoices-section">
          <div className="commission-section-heading">
            <div>
              <h2>
                {isSinhala ? "කොමිස් Invoices" : "Commission Invoices"}
              </h2>
              <p>
                {isSinhala
                  ? "ඔබට නිකුත් කර ඇති සතිපතා කොමිස් Invoices."
                  : "Your weekly commission invoice records."}
              </p>
            </div>

            <span className="commission-invoice-count">
              {summary.totalInvoices} Invoices
            </span>
          </div>

          {loading ? (
            <div className="commission-loading">
              <LoaderCircle className="commission-spin" size={35} />
              <p>
                {isSinhala ? "Invoices ලබාගනිමින්..." : "Loading commission invoices..."}
              </p>
            </div>
          ) : invoices.length === 0 ? (
            <div className="commission-empty">
              <Receipt size={42} />
              <h3>
                {isSinhala ? "Invoices නොමැත" : "No Commission Invoices"}
              </h3>
              <p>
                {isSinhala
                  ? "ඔබට නිකුත් කරන Commission Invoices මෙහි පෙන්වනු ඇත."
                  : "Your commission invoices will appear here when issued."}
              </p>
            </div>
          ) : (
            <div className="commission-table-wrapper">
              <table className="commission-table">
                <thead>
                  <tr>
                    <th>{isSinhala ? "Invoice අංකය" : "Invoice Number"}</th>
                    <th>{isSinhala ? "කාලසීමාව" : "Period"}</th>
                    <th>{isSinhala ? "මුළු කොමිස්" : "Commission"}</th>
                    <th>{isSinhala ? "ගෙවා ඇති" : "Paid"}</th>
                    <th>{isSinhala ? "ඉතිරිය" : "Outstanding"}</th>
                    <th>Due Date</th>
                    <th>{isSinhala ? "තත්ත්වය" : "Status"}</th>
                    <th>{isSinhala ? "ක්‍රියාමාර්ග" : "Actions"}</th>
                  </tr>
                </thead>

                <tbody>
                  {invoices.map((invoice) => {
                    const pending =
                      getInvoiceStatus(invoice) === "payment_submitted";

                    const payable =
                      canPayInvoice(invoice) && !pending;

                    return (
                      <tr key={invoice._id}>
                        <td className="commission-invoice-number">
                          {invoice.invoiceNumber || "-"}
                        </td>

                        <td>
                          {formatDate(invoice.periodStart)}
                          {" - "}
                          {formatDate(invoice.periodEnd)}
                        </td>

                        <td>{formatCurrency(invoice.totalCommission)}</td>

                        <td className="commission-paid-value">
                          {formatCurrency(invoice.paidAmount)}
                        </td>

                        <td className="commission-outstanding-value">
                          {formatCurrency(invoice.outstandingAmount)}
                        </td>

                        <td>{formatDate(invoice.dueDate)}</td>

                        <td>
                          <span className={`commission-status status-${invoice.status}`}>
                            {getStatusLabel(invoice.status)}
                          </span>
                        </td>

                        <td>
                          <div className="commission-return-actions">
                            <button
                              type="button"
                              className="commission-view-btn"
                              onClick={() => openInvoiceDetails(invoice)}
                            >
                              <Eye size={15} />
                              {isSinhala ? "බලන්න" : "View"}
                            </button>

                            {payable && (
                              <button
                                type="button"
                                className="commission-view-btn"
                                disabled={payhereLoading}
                                onClick={() => startInvoicePayHere(invoice)}
                              >
                                {activePayhereTarget === `invoice-${invoice._id}`
                                  ? <LoaderCircle size={15} className="commission-spin" />
                                  : <CreditCard size={15} />}
                                PayHere
                              </button>
                            )}

                            {pending && (
                              <span className="commission-status status-pending">
                                Pending
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* INVOICE DETAILS MODAL */}
        {selectedInvoice && (
          <div
            className="commission-modal-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeInvoiceDetails();
              }
            }}
          >
            <div
              className="commission-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="commission-modal-title"
            >
              <div className="commission-modal-header">
                <div>
                  <span>
                    {isSinhala ? "INVOICE විස්තර" : "INVOICE DETAILS"}
                  </span>

                  <h2 id="commission-modal-title">
                    {selectedInvoice.invoiceNumber || "Commission Invoice"}
                  </h2>
                </div>

                <button
                  type="button"
                  className="commission-modal-close"
                  onClick={closeInvoiceDetails}
                  aria-label="Close"
                >
                  <X size={21} />
                </button>
              </div>

              {detailsLoading ? (
                <div className="commission-loading">
                  <LoaderCircle className="commission-spin" size={32} />
                  <p>
                    {isSinhala
                      ? "Invoice විස්තර ලබාගනිමින්..."
                      : "Loading invoice details..."}
                  </p>
                </div>
              ) : invoiceDetails?.invoice ? (
                <div className="commission-modal-content">
                  {error && (
                    <div className="commission-alert error">
                      <AlertCircle size={18} />
                      {error}
                    </div>
                  )}

                  {message && (
                    <div className="commission-alert success">
                      <CheckCircle2 size={18} />
                      {message}
                    </div>
                  )}

                  {/* INVOICE SUMMARY */}
                  <div className="commission-detail-grid">
                    <div>
                      <span>{isSinhala ? "මුළු කොමිස්" : "Total Commission"}</span>
                      <strong>
                        {formatCurrency(invoiceDetails.invoice.totalCommission)}
                      </strong>
                    </div>

                    <div>
                      <span>{isSinhala ? "ගෙවා ඇති මුදල" : "Paid Amount"}</span>
                      <strong>
                        {formatCurrency(invoiceDetails.invoice.paidAmount)}
                      </strong>
                    </div>

                    <div>
                      <span>{isSinhala ? "ඉතිරි මුදල" : "Outstanding"}</span>
                      <strong className="commission-detail-outstanding">
                        {formatCurrency(invoiceDetails.invoice.outstandingAmount)}
                      </strong>
                    </div>

                    <div>
                      <span>{isSinhala ? "ගෙවිය යුතු දිනය" : "Due Date"}</span>
                      <strong>
                        {formatDate(invoiceDetails.invoice.dueDate)}
                      </strong>
                    </div>
                  </div>

                  <div className="commission-invoice-meta">
                    <p>
                      <CalendarDays size={17} />
                      <span>
                        {formatDate(invoiceDetails.invoice.periodStart)}
                        {" - "}
                        {formatDate(invoiceDetails.invoice.periodEnd)}
                      </span>
                    </p>

                    <p>
                      <Clock size={17} />
                      <span>
                        {getStatusLabel(invoiceDetails.invoice.status)}
                      </span>
                    </p>
                  </div>

                  {/* PAYMENT HISTORY */}
                  <div className="commission-history-section">
                    <h3>
                      <FileText size={18} />
                      {isSinhala ? "ගෙවීම් ඉතිහාසය" : "Payment History"}
                    </h3>

                    {invoiceDetails.payments?.length > 0 ? (
                      <div className="commission-payment-history">
                        {invoiceDetails.payments.map((payment) => (
                          <div
                            className="commission-payment-history-row"
                            key={payment._id}
                          >
                            <div>
                              <strong>{formatCurrency(payment.amount)}</strong>
                              <span>
                                {formatDate(payment.submittedAt)}
                                {" • "}
                                {payment.paymentMethod === "payhere"
                                  ? "PayHere"
                                  : payment.paymentReference || "-"}
                              </span>
                            </div>

                            <span className={`commission-status status-${payment.status}`}>
                              {getStatusLabel(payment.status)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="commission-no-history">
                        {isSinhala
                          ? "තවම ගෙවීම් ඉතිහාසයක් නොමැත."
                          : "No payment history available."}
                      </p>
                    )}
                  </div>

                  {/* PAYMENT OPTIONS */}
                  {canPayInvoice(invoiceDetails.invoice) &&
                    !hasPendingPayment && (
                    <>
                      {/* PAYHERE */}
                      <div className="commission-payment-form">
                        <div className="commission-form-heading">
                          <h3>
                            <CreditCard size={18} />
                            {isSinhala
                              ? "Invoice එක PayHere මඟින් ගෙවන්න"
                              : "Pay Invoice with PayHere"}
                          </h3>

                          <p>
                            {isSinhala
                              ? "PayHere ආරක්ෂිත ගෙවීම් පිටුවට යන්න."
                              : "Continue to PayHere's secure payment page."}
                          </p>
                        </div>

                        <div className="commission-payment-amount-info">
                          <span>
                            {isSinhala ? "ගෙවීමට ඉතිරි මුදල" : "Amount to Pay"}
                          </span>
                          <strong>
                            {formatCurrency(invoiceDetails.invoice.outstandingAmount)}
                          </strong>
                        </div>

                        <button
                          type="button"
                          className="commission-submit-btn"
                          onClick={() => startInvoicePayHere(invoiceDetails.invoice)}
                          disabled={payhereLoading || submitting}
                        >
                          {activePayhereTarget ===
                          `invoice-${invoiceDetails.invoice._id}`
                            ? <LoaderCircle size={18} className="commission-spin" />
                            : <CreditCard size={18} />}

                          {isSinhala
                            ? "Invoice එක PayHere මඟින් ගෙවන්න"
                            : "Pay Invoice with PayHere"}
                        </button>
                      </div>

                      {/* BANK TRANSFER */}
                      <form
                        className="commission-payment-form"
                        onSubmit={submitPayment}
                      >
                        <div className="commission-form-heading">
                          <h3>
                            <Banknote size={18} />
                            {isSinhala
                              ? "බැංකු මාරු කිරීමෙන් ගෙවන්න"
                              : "Bank Transfer Payment"}
                          </h3>

                          <p>
                            {isSinhala
                              ? "බැංකු මාරු කිරීමෙන් පසු ගෙවීම් සාක්ෂිය Upload කරන්න."
                              : "Upload your bank transfer receipt for admin verification."}
                          </p>
                        </div>

                        <div className="commission-payment-amount-info">
                          <span>
                            {isSinhala ? "ගෙවීමට ඉතිරි මුදල" : "Remaining Amount"}
                          </span>
                          <strong>
                            {formatCurrency(invoiceDetails.invoice.outstandingAmount)}
                          </strong>
                        </div>

                        <div className="commission-form-group">
                          <label>
                            {isSinhala ? "ගෙවූ මුදල (Rs.)" : "Payment Amount (Rs.)"}
                          </label>

                          <input
                            type="number"
                            min="0.01"
                            max={invoiceDetails.invoice.outstandingAmount}
                            step="0.01"
                            value={paymentAmount}
                            onChange={(event) => setPaymentAmount(event.target.value)}
                            placeholder="Enter payment amount"
                            required
                          />
                        </div>

                        <div className="commission-form-group">
                          <label>
                            {isSinhala ? "ගෙවීම් ක්‍රමය" : "Payment Method"}
                          </label>

                          <select
                            value={paymentMethod}
                            onChange={(event) => setPaymentMethod(event.target.value)}
                            required
                          >
                            <option value="bank_transfer">
                              {isSinhala ? "බැංකු මාරු කිරීම" : "Bank Transfer"}
                            </option>
                            <option value="other">
                              {isSinhala ? "වෙනත්" : "Other"}
                            </option>
                          </select>
                        </div>

                        <div className="commission-form-group">
                          <label>Payment Reference</label>

                          <input
                            type="text"
                            maxLength={100}
                            value={paymentReference}
                            onChange={(event) => setPaymentReference(event.target.value)}
                            placeholder="Enter transaction/reference number"
                            required
                          />
                        </div>

                        <div className="commission-form-group">
                          <label>
                            {isSinhala ? "ගෙවීම් සාක්ෂිය" : "Payment Proof"}
                          </label>

                          <label className="commission-upload-box">
                            <Upload size={23} />

                            <span>
                              {paymentProof
                                ? paymentProof.name
                                : isSinhala
                                  ? "Receipt / Screenshot Upload කරන්න"
                                  : "Upload receipt or payment screenshot"}
                            </span>

                            <small>
                              {isSinhala
                                ? "Image හෝ PDF ගොනුවක් තෝරන්න"
                                : "Select your payment proof file"}
                            </small>

                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(event) =>
                                setPaymentProof(event.target.files?.[0] || null)
                              }
                              required
                            />
                          </label>
                        </div>

                        <button
                          type="submit"
                          className="commission-submit-btn"
                          disabled={submitting || payhereLoading}
                        >
                          {submitting ? (
                            <>
                              <LoaderCircle size={18} className="commission-spin" />
                              {isSinhala ? "යවමින්..." : "Submitting..."}
                            </>
                          ) : (
                            <>
                              <Upload size={18} />
                              {isSinhala
                                ? "ගෙවීම් සාක්ෂිය යවන්න"
                                : "Submit Payment Proof"}
                            </>
                          )}
                        </button>
                      </form>
                    </>
                  )}

                  {hasPendingPayment && (
                    <div className="commission-pending-notice">
                      <Clock size={19} />
                      <span>
                        {isSinhala
                          ? "ඔබගේ ගෙවීම Pending තත්ත්වයේ පවතී. එය අවසන් වන තෙක් තවත් ගෙවීමක් ආරම්භ කළ නොහැක."
                          : "A payment for this invoice is currently pending. You cannot start another payment until it is resolved."}
                      </span>
                    </div>
                  )}

                  {getInvoiceStatus(invoiceDetails.invoice) === "paid" && (
                    <div className="commission-pending-notice">
                      <CheckCircle2 size={19} />
                      <span>
                        {isSinhala
                          ? "මෙම Invoice එක සම්පූර්ණයෙන් ගෙවා අවසන්."
                          : "This invoice has been fully paid."}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="commission-empty">
                  <AlertCircle size={32} />
                  <p>
                    {isSinhala
                      ? "Invoice විස්තර ලබාගත නොහැක."
                      : "Invoice details are unavailable."}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default ProviderCommissionPayments;
