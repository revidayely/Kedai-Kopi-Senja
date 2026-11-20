"use client";

import { useState } from "react";

type ApiResponse = {
  message?: string;
};

export default function PasswordChangeForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await response.json() as ApiResponse;

      setIsError(!response.ok);
      setMessage(data.message ?? "Terjadi kesalahan saat mengubah password");

      if (response.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setIsError(true);
      setMessage("Tidak dapat terhubung ke server");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <label className="grid gap-2 text-sm font-medium text-slate-700">
        Password saat ini
        <input
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          className="rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-amber-600"
        />
      </label>

      <label className="grid gap-2 text-sm font-medium text-slate-700">
        Password baru
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          className="rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-amber-600"
        />
        <span className="text-xs font-normal text-slate-500">Minimal 8 karakter.</span>
      </label>

      <label className="grid gap-2 text-sm font-medium text-slate-700">
        Konfirmasi password baru
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-amber-600"
        />
      </label>

      {message && (
        <p
          role={isError ? "alert" : "status"}
          className={`rounded-lg p-3 text-sm ${
            isError ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Menyimpan..." : "Simpan password baru"}
      </button>
    </form>
  );
}
