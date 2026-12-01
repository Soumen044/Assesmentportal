'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function BrandHeader() {
  const pathname = usePathname();

  if (pathname?.startsWith('/student/exam')) {
    return null;
  }

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 h-14 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <img
              src="/logo0300.png"
              alt="NSIC TSC Howrah Logo"
              className="h-9 w-9 shrink-0 rounded-lg border border-slate-200/80 bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-xs font-bold tracking-tight text-slate-900 sm:text-sm">
                  NSIC TSC Howrah
                </span>
                <span className="hidden rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 sm:inline-block">
                  E-Assessment Portal
                </span>
              </div>
              <p className="truncate text-[10px] text-slate-500 sm:text-[11px]">
                Technical Services Centre • Japangate, Balitikuri, Howrah – 711113
              </p>
            </div>
          </Link>

          <div className="hidden items-center gap-2 md:flex">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-600">
              National Small Industries Corporation
            </span>
          </div>
        </div>
      </header>
      <div className="h-14" aria-hidden="true" />
    </>
  );
}
