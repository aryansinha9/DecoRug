import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: PageProps<"/dashboard/login">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const sp = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-4">
      <div className="card w-full max-w-sm p-6">
        <p className="text-sm font-bold tracking-wide">DECORUG CASTLE HILL</p>
        <h1 className="mt-2 text-xl">Staff sign in</h1>
        <LoginForm next={typeof sp.next === "string" ? sp.next : ""} />
      </div>
    </main>
  );
}
