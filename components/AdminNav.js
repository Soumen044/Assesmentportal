'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearAdminSession } from '../lib/adminSession';

const links = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/library', label: 'Assessment Studio' },
  { href: '/admin/live', label: 'Live Assessments' },
  { href: '/admin/previous', label: 'Previous Assessments' }
];

export default function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(new Date());

  const handleLogout = () => {
    clearAdminSession({ forceRedirect: false });
    router.push('/admin/login');
  };

  return (
    <nav className="card-strong mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between fade-rise">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className="badge-blue">NSIC TSC Howrah</div>
          <div className="badge-slate">{todayLabel}</div>
        </div>
        <div>
          <p className="section-title">Assessment Command Center</p>
          <p className="text-compact text-slate-600">Create papers, manage live waiting rooms, monitor 90+ students & export reports.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
              pathname === link.href || (link.href === '/admin/library' && pathname === '/admin/create')
                ? 'bg-blue-950 text-white shadow-md shadow-blue-950/20'
                : 'bg-white/80 text-slate-700 hover:bg-blue-100 hover:text-blue-950'
            }`}
          >
            {link.label}
          </Link>
        ))}
        <button className="btn-accent" onClick={handleLogout}>Logout</button>
      </div>
    </nav>
  );
}
