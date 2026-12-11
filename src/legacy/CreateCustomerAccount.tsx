"use client";

import { useState, type FormEvent } from "react";
import { color, font, radius } from "./design-system/tokens";
import { Button } from "./design-system/primitives";
import { registerCustomerAction } from "@/app/(frontend)/auth-actions";

export function CreateCustomerAccount({
  onBackToSignIn,
  onSuccess,
}: {
  onBackToSignIn: () => void;
  onSuccess: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!fullName.trim()) nextErrors.fullName = "Full name is required.";
    if (!email.trim()) nextErrors.email = "Email address is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!mobile.trim()) nextErrors.mobile = "Mobile number is required.";
    else if (!/^09\d{9}$/.test(mobile.trim())) {
      nextErrors.mobile = "Use Philippine format: 09XXXXXXXXX (11 digits).";
    }
    if (!password) nextErrors.password = "Password is required.";
    else if (password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }
    if (!confirmPassword) nextErrors.confirmPassword = "Confirm your password.";
    else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    setServerError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await registerCustomerAction({
        fullName,
        email,
        mobile,
        password,
      });
      if (!res.ok) {
        if (res.field) {
          setErrors({ [res.field]: res.message });
        } else {
          setServerError(res.message);
        }
        return;
      }
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  }

  const inputStyle = (hasError: boolean) => ({
    width: "100%",
    padding: "10px 12px",
    borderRadius: radius.control,
    border: `1px solid ${hasError ? color.statusRed : color.gfa100}`,
    background: color.white,
    fontFamily: font.sans,
    fontSize: 13.5,
    color: color.gfa800,
    outline: "none",
    boxSizing: "border-box" as const,
  });

  const labelStyle = {
    display: "block",
    fontFamily: font.sans,
    fontSize: 12.5,
    fontWeight: 600,
    color: color.gfa800,
    marginBottom: 6,
  };

  const errStyle = {
    fontFamily: font.sans,
    fontSize: 12,
    color: color.statusRed,
    marginTop: 4,
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: color.gfa50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
      }}
    >
      <div style={{ width: "100%", maxWidth: 400 }}>
        <h1
          style={{
            fontFamily: font.serif,
            fontSize: 28,
            fontWeight: 700,
            color: color.gfa800,
            margin: "0 0 6px",
          }}
        >
          Create your account
        </h1>
        <p
          style={{
            fontFamily: font.sans,
            fontSize: 13.5,
            color: color.gfa300,
            margin: "0 0 24px",
          }}
        >
          Sign up to start shopping with GFA.
        </p>

        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label htmlFor="reg-name" style={labelStyle}>Full name</label>
            <input
              id="reg-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Juan Dela Cruz"
              style={inputStyle(!!errors.fullName)}
            />
            {errors.fullName && <div style={errStyle}>{errors.fullName}</div>}
          </div>

          <div>
            <label htmlFor="reg-email" style={labelStyle}>Email address</label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={inputStyle(!!errors.email)}
            />
            {errors.email && <div style={errStyle}>{errors.email}</div>}
          </div>

          <div>
            <label htmlFor="reg-mobile" style={labelStyle}>Mobile number</label>
            <input
              id="reg-mobile"
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="09171234567"
              style={inputStyle(!!errors.mobile)}
            />
            {errors.mobile && <div style={errStyle}>{errors.mobile}</div>}
          </div>

          <div>
            <label htmlFor="reg-password" style={labelStyle}>Password</label>
            <div style={{ position: "relative" }}>
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                style={{ ...inputStyle(!!errors.password), paddingRight: 40 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: color.gfa300,
                  fontSize: 12,
                }}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && <div style={errStyle}>{errors.password}</div>}
          </div>

          <div>
            <label htmlFor="reg-confirm" style={labelStyle}>Confirm password</label>
            <div style={{ position: "relative" }}>
              <input
                id="reg-confirm"
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                style={{ ...inputStyle(!!errors.confirmPassword), paddingRight: 40 }}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: color.gfa300,
                  fontSize: 12,
                }}
              >
                {showConfirm ? "Hide" : "Show"}
              </button>
            </div>
            {errors.confirmPassword && <div style={errStyle}>{errors.confirmPassword}</div>}
          </div>

          {serverError && <div style={errStyle}>{serverError}</div>}

          <div style={{ marginTop: 4 }}>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Creating account…" : "Create account"}
            </Button>
          </div>
        </form>

        <div style={{ marginTop: 18, textAlign: "center", fontFamily: font.sans, fontSize: 12.5, color: color.gfa300 }}>
          Already have an account?{" "}
          <button
            type="button"
            onClick={onBackToSignIn}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: color.gfa500,
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: font.sans,
              fontSize: 12.5,
            }}
          >
            Sign in
          </button>
        </div>
      </div>
    </div>
  );
}
