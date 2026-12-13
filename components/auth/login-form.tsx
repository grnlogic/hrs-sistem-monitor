"use client";

import type React from "react";
import { useState } from "react";
import { signIn } from "next-auth/react";
import Image from "next/image";
import Logo from "@/app/image/png.png";

export function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Username atau password salah. Silakan coba lagi.");
        setIsLoading(false);
        return;
      }

      if (result?.ok) {
        const res = await fetch("/api/auth/session");
        const session = await res.json();
        const role = session?.user?.role;
        window.location.href = role === "AKUNTANSI" ? "/dashboard/salary/staff" : "/dashboard";
      } else {
        setError("Login gagal. Silakan coba lagi.");
        setIsLoading(false);
      }
    } catch {
      setError("Terjadi kesalahan saat menghubungi server.");
      setIsLoading(false);
    }
  };

  return (
    <section className="hrd-tile">
      <div className="mb-4 flex items-center gap-3">
        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-1 flex items-center justify-center">
          <Image
            src={Logo}
            alt="Logo PT Padud Jaya Putera"
            width={40}
            height={40}
            className="h-full w-full object-contain"
            priority
          />
        </div>
        <p className="dim m-0 text-[14px]">PT Padud Jaya Putera</p>
      </div>

      <h1 className="m-0 mb-1.5 text-[28px] font-bold leading-tight tracking-[-0.02em] text-[var(--ink)]">
        Sistem Manajemen HRD
      </h1>
      <p className="dim m-0 mb-5 text-[15px]">
        Masukkan kredensial akun Anda untuk melanjutkan.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="hrd-form cols1">
          <div className="hrd-field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              className="hrd-input"
              type="text"
              placeholder="Masukkan username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLoading}
              autoComplete="username"
              required
            />
          </div>

          <div className="hrd-field">
            <label htmlFor="password">Password</label>
            <div className="flex gap-2">
              <input
                id="password"
                className="hrd-input"
                type={showPassword ? "text" : "password"}
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="hrd-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isLoading}
              >
                {showPassword ? "Tutup" : "Lihat"}
              </button>
            </div>
            {error && (
              <span className="text-[14px] text-[var(--danger)]" role="alert">
                {error}
              </span>
            )}
          </div>
        </div>

        <div className="hrd-form-foot mt-5">
          <button
            className="hrd-btn primary w-full"
            type="submit"
            disabled={isLoading}
          >
            {isLoading ? "Memproses..." : "Masuk"}
          </button>
        </div>
      </form>

      <p className="hrd-hint mt-[18px] mb-0 text-center">
        &copy; {new Date().getFullYear()} PT Padud Jaya Putera
      </p>
    </section>
  );
}
