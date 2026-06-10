import Link from "next/link";
import { APP_NAME } from "@/lib/constants";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-xl font-bold text-white">
          L
        </span>
        <span className="text-xl font-bold tracking-tight">{APP_NAME}</span>
      </Link>
      <div className="card w-full max-w-md animate-fade-up !p-8">{children}</div>
    </div>
  );
}
