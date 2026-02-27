"use client";

import Link from "next/link";

export default function PendingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-100 px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8 text-center">
        <h1 className="text-2xl font-bold text-stone-900 mb-2">Account Pending</h1>
        <p className="text-stone-600 mb-6">
          Your account is awaiting approval. An owner will need to approve your registration
          before you can access the system.
        </p>
        <Link
          href="/login"
          className="inline-block py-2 px-4 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg"
        >
          Back to Login
        </Link>
      </div>
    </div>
  );
}
