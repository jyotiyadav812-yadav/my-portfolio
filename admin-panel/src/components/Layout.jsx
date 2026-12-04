import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../contexts/AuthContext';
import {
  LogOut,
  User,
  Mail,
  LayoutDashboard,
  Palette,
  List,
  GraduationCap,
  MessageCircle,
  Briefcase,
  Sparkles,
  Menu,
  Shield,
  Inbox,
  ExternalLink,
  X,
  KeyRound,
  Newspaper,
  Search,
} from 'lucide-react';

const groups = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Portfolio Editor', Icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Content',
    items: [
      { to: '/site', label: 'Site & Hero', Icon: Sparkles },
      { to: '/nav', label: 'Navigation', Icon: List },
      { to: '/profile', label: 'Profile', Icon: User },
      { to: '/skills', label: 'Skills', Icon: List },
      { to: '/tools', label: 'AI Tools', Icon: Briefcase },
      { to: '/projects', label: 'Projects', Icon: Briefcase },
      { to: '/blog', label: 'Blog Manager', Icon: Newspaper },
      { to: '/education', label: 'Education', Icon: GraduationCap },
      { to: '/faq', label: 'FAQ', Icon: MessageCircle },
    ],
  },
  {
    label: 'Settings',
    items: [
      { to: '/contact', label: 'Contact', Icon: Mail },
      { to: '/footer', label: 'Footer', Icon: LayoutDashboard },
      { to: '/style', label: 'Style & Fonts', Icon: Palette },
      { to: '/seo', label: 'SEO', Icon: Search },
      { to: '/messages', label: 'Messages', Icon: Inbox },
      { to: '/admins', label: 'Admins', Icon: Shield },
      { to: '/account', label: 'Account', Icon: KeyRound },
    ],
  },
];

const allItems = groups.flatMap((group) => group.items);
const siteUrl = import.meta.env.VITE_SITE_URL || '/portfolio/index.html';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const current = allItems.find((item) => item.to === location.pathname);
  const pageTitle = current?.label ?? 'Portfolio Editor';

  const handleLogout = async () => {
    if (!window.confirm('Are you sure you want to log out?')) return;
    try {
      await logout();
    } catch (e) {
      console.error('Logout error:', e);
    }
    navigate('/login', { replace: true });
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-[#F8F7FF] flex flex-col">
      <Helmet>
        <title>{pageTitle} · Portfolio Admin</title>
        <meta name="description" content={`Manage ${pageTitle.toLowerCase()} for Jyoti Yadav's portfolio.`} />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <aside
        className="fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col border-r border-[#B69CFF]/20 bg-white transition-transform duration-300 -translate-x-full lg:translate-x-0"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#B69CFF]/20 px-4">
          <NavLink to="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#67DDF5] text-[11px] font-bold text-white shadow-lg shadow-purple-300/40">
              JY
            </span>
            <span className="font-bold text-[#25243A] tracking-tight">Admin</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg p-1 text-[#25243A]/50 hover:bg-[#F3EDFF] lg:hidden transition"
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 space-y-1">
          {groups.map((group) => (
            <div key={group.label} className="px-4">
              <p className="mb-2 mt-3 px-2 text-[10px] font-bold uppercase tracking-[.25em] text-[#8B5CF6]/60">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map(({ to, label, Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#F3EDFF] text-[#8B5CF6] shadow-sm'
                          : 'text-[#25243A]/60 hover:bg-[#F8F7FF] hover:text-[#8B5CF6]'
                      }`
                    }
                  >
                    <Icon size={15} className="shrink-0" />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-[#B69CFF]/20 p-4 space-y-3">
          <a
            href={siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#B69CFF]/30 px-3 py-2 text-xs font-medium text-[#8B5CF6] transition-all hover:bg-[#F3EDFF] hover:text-[#67DDF5]"
          >
            View portfolio <ExternalLink size={12} />
          </a>
          <a
            href={`${siteUrl}#/blog`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#B69CFF]/30 px-3 py-2 text-xs font-medium text-[#8B5CF6] transition-all hover:bg-[#F3EDFF] hover:text-[#67DDF5]"
          >
            View blog <ExternalLink size={12} />
          </a>
          <div className="flex items-center gap-2.5 px-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#67DDF5] text-[10px] font-bold text-white shadow-md">
              {user?.email?.slice(0, 2).toUpperCase() || 'AD'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-medium text-[#25243A]">{user?.email}</p>
              <p className="text-[9px] text-[#25243A]/40 uppercase tracking-wider">Administrator</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
              className="rounded-lg p-1 text-[#25243A]/40 hover:bg-red-50 hover:text-red-600 transition"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        className="md:hidden fixed bottom-6 right-6 z-40 w-10 h-10 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#67DDF5] text-white shadow-lg shadow-purple-300/50 flex items-center justify-center hover:scale-105 transition"
        aria-label="Open menu"
      >
        <Menu size={18} />
      </button>

      {menuOpen && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          />
          <aside
            className="fixed inset-y-0 right-0 z-40 flex w-[260px] flex-col border-l border-[#B69CFF]/20 bg-white shadow-xl"
          >
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#B69CFF]/20 px-3">
              <span className="font-bold text-[#25243A] text-sm">Menu</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-1 text-[#25243A]/50 hover:bg-[#F3EDFF] transition"
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 space-y-0.5">
              {groups.map((group) => (
                <div key={group.label} className="px-3">
                  <p className="mb-1.5 mt-2 px-1 text-[9px] font-semibold uppercase tracking-[.2em] text-[#25243A]/40">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map(({ to, label, Icon, end }) => (
                      <NavLink
                        key={to}
                        to={to}
                        end={end}
                        onClick={() => setMenuOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                            isActive
                              ? 'bg-[#F3EDFF] font-bold text-[#8B5CF6]'
                              : 'font-medium text-[#25243A]/60 hover:bg-[#F8F7FF] hover:text-[#8B5CF6]'
                          }`
                        }
                      >
                        <Icon size={15} className="shrink-0" />
                        <span className="truncate">{label}</span>
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
        </>
      )}

      <div className="min-w-0 lg:pl-[250px] flex-1 flex flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[#B69CFF]/20 bg-white/80 backdrop-blur px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="rounded-lg p-1 text-[#25243A]/50 hover:bg-[#F8F7FF] lg:hidden transition"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold text-[#25243A]">{pageTitle}</h1>
            <p className="text-[10px] text-[#25243A]/40 uppercase tracking-wider">Edit your portfolio content</p>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <a
              href={siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#B69CFF]/30 px-2.5 py-1.5 text-xs font-medium text-[#8B5CF6] transition-all hover:bg-[#F3EDFF] hover:text-[#67DDF5]"
            >
              View portfolio <ExternalLink size={12} />
            </a>
            <a
              href={`${siteUrl}#/blog`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#B69CFF]/30 px-2.5 py-1.5 text-xs font-medium text-[#8B5CF6] transition-all hover:bg-[#F3EDFF] hover:text-[#67DDF5]"
            >
              View blog <ExternalLink size={12} />
            </a>
            <span className="hidden sm:inline text-[10px] text-[#25243A]/40">{user?.email}</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#67DDF5] text-[10px] font-bold text-white shadow-md">
              {user?.email?.slice(0, 2).toUpperCase() || 'AD'}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 pb-12 pt-4 sm:px-6">
          <div className="mx-auto w-full max-w-[1100px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
