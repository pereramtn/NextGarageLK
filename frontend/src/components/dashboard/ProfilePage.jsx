
import { useEffect, useState } from "react";
import {
    UserRound,
    Mail,
    Phone,
    ShieldCheck,
    Camera,
    Pencil,
    Save,
    X,
    LockKeyhole,
    CheckCircle2
} from "lucide-react";

import DashboardLayout from "./DashboardLayout";
import "./ProfilePage.css";

const roleDetails = {
    admin: {
        title: "My Profile",
        subtitle: "Manage your administrator account details.",
        label: "Administrator"
    },
    provider: {
        title: "My Profile",
        subtitle: "Manage your service provider account details.",
        label: "Service Provider"
    },
    customer: {
        title: "My Profile",
        subtitle: "Manage your personal account details.",
        label: "Customer"
    }
};

function getStoredAccount() {
    try {
        const raw =
            localStorage.getItem("nextgarage_account") ||
            sessionStorage.getItem("nextgarage_account");

        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function ProfilePage({ role }) {
    const details = roleDetails[role] || roleDetails.customer;

    const [account] = useState(getStoredAccount);

    const [profile, setProfile] = useState(() => ({
        name:
            account.name ||
            account.fullName ||
            account.businessName ||
            "",
        email: account.email || "",
        phone:
            account.phone ||
            account.phoneNumber ||
            "",
        image:
            account.profileImage ||
            account.profilePicture ||
            ""
    }));

    const [form, setForm] = useState(profile);
    const [editing, setEditing] = useState(false);
    const [success, setSuccess] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        if (!success) return;

        const timer = setTimeout(() => setSuccess(""), 3500);
        return () => clearTimeout(timer);
    }, [success]);

    const updateField = (field, value) => {
        setForm(previous => ({
            ...previous,
            [field]: value
        }));
    };

    const handleImageChange = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setError("Please select a valid image.");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError("Image size must be less than 5 MB.");
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            updateField("image", reader.result);
            setError("");
        };

        reader.readAsDataURL(file);
    };

    const handleEdit = () => {
        setForm(profile);
        setEditing(true);
        setError("");
        setSuccess("");
    };

    const handleCancel = () => {
        setForm(profile);
        setEditing(false);
        setError("");
    };

    const handleSave = (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!form.name.trim()) {
            setError("Full name is required.");
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
            setError("Please enter a valid email address.");
            return;
        }

        if (!form.phone.trim()) {
            setError("Phone number is required.");
            return;
        }

        setProfile(form);
        setEditing(false);

        // Frontend preview only.
        // Connect this form to the profile API for permanent database updates.
        setSuccess("Profile changes updated in this session.");
    };

    const initials = profile.name
        ? profile.name.trim().charAt(0).toUpperCase()
        : "U";

    return (
        <DashboardLayout role={role} pageTitle="My Profile">
            <div className="profile-page">

                <div className="profile-page-heading">
                    <div>
                        <span className="profile-eyebrow">
                            ACCOUNT SETTINGS
                        </span>
                        <h1>My Profile</h1>
                        <p>{details.subtitle}</p>
                    </div>

                    {!editing && (
                        <button
                            className="profile-edit-button"
                            onClick={handleEdit}
                        >
                            <Pencil size={17} />
                            Edit Profile
                        </button>
                    )}
                </div>

                {success && (
                    <div className="profile-alert profile-success">
                        <CheckCircle2 size={19} />
                        {success}
                    </div>
                )}

                {error && (
                    <div className="profile-alert profile-error">
                        {error}
                    </div>
                )}

                <div className="profile-content-grid">

                    <section className="profile-card profile-summary-card">
                        <div className="profile-cover">
                            <div className="profile-cover-decoration" />
                        </div>

                        <div className="profile-avatar-area">
                            <div className="profile-avatar">
                                {form.image ? (
                                    <img src={form.image} alt="Profile" />
                                ) : (
                                    <span>{initials}</span>
                                )}

                                {editing && (
                                    <label className="profile-camera-button">
                                        <Camera size={17} />
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleImageChange}
                                            hidden
                                        />
                                    </label>
                                )}
                            </div>
                        </div>

                        <div className="profile-summary-info">
                            <h2>{profile.name || "Your Name"}</h2>
                            <p>{details.label}</p>

                            <span className="profile-role-badge">
                                <ShieldCheck size={15} />
                                {details.label} Account
                            </span>
                        </div>

                        <div className="profile-summary-divider" />

                        <div className="profile-summary-detail">
                            <Mail size={18} />
                            <span>{profile.email || "Email not added"}</span>
                        </div>

                        <div className="profile-summary-detail">
                            <Phone size={18} />
                            <span>{profile.phone || "Phone not added"}</span>
                        </div>
                    </section>

                    <section className="profile-card profile-details-card">
                        <div className="profile-section-heading">
                            <div>
                                <h2>Personal Information</h2>
                                <p>View and update your account information.</p>
                            </div>
                            <UserRound size={23} />
                        </div>

                        <form onSubmit={handleSave}>
                            <div className="profile-form-grid">

                                <div className="profile-field">
                                    <label>Full Name</label>
                                    <div className="profile-input-wrap">
                                        <UserRound size={18} />
                                        <input
                                            type="text"
                                            value={editing ? form.name : profile.name}
                                            readOnly={!editing}
                                            onChange={e => updateField("name", e.target.value)}
                                            placeholder="Enter your full name"
                                        />
                                    </div>
                                </div>

                                <div className="profile-field">
                                    <label>Email Address</label>
                                    <div className="profile-input-wrap">
                                        <Mail size={18} />
                                        <input
                                            type="email"
                                            value={editing ? form.email : profile.email}
                                            readOnly={!editing}
                                            onChange={e => updateField("email", e.target.value)}
                                            placeholder="Enter your email"
                                        />
                                    </div>
                                </div>

                                <div className="profile-field">
                                    <label>Phone Number</label>
                                    <div className="profile-input-wrap">
                                        <Phone size={18} />
                                        <input
                                            type="tel"
                                            value={editing ? form.phone : profile.phone}
                                            readOnly={!editing}
                                            onChange={e => updateField("phone", e.target.value)}
                                            placeholder="Enter your phone number"
                                        />
                                    </div>
                                </div>

                                <div className="profile-field">
                                    <label>Account Role</label>
                                    <div className="profile-input-wrap profile-readonly-field">
                                        <LockKeyhole size={18} />
                                        <input
                                            type="text"
                                            value={details.label}
                                            readOnly
                                        />
                                    </div>
                                </div>

                            </div>

                            {editing && (
                                <div className="profile-form-actions">
                                    <button
                                        type="button"
                                        className="profile-cancel-button"
                                        onClick={handleCancel}
                                    >
                                        <X size={17} />
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="profile-save-button"
                                    >
                                        <Save size={17} />
                                        Save Changes
                                    </button>
                                </div>
                            )}
                        </form>

                        <div className="profile-security-note">
                            <ShieldCheck size={21} />
                            <div>
                                <strong>Your account matters</strong>
                                <p>
                                    Keep your contact details up to date
                                    to receive important booking notifications.
                                </p>
                            </div>
                        </div>
                    </section>

                </div>
            </div>
        </DashboardLayout>
    );
}

export default ProfilePage;
