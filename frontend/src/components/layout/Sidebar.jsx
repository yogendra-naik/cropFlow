import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Sprout,
  CloudSun,
  CalendarClock,
  TrendingDown,
  Store,
  Award,
  Truck,
  Layers,
  User,
  Settings,
  Leaf,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/farms', label: 'My Farms', icon: MapPin },
  { path: '/crops', label: 'Crops', icon: Sprout },
  { path: '/weather', label: 'Weather', icon: CloudSun },
  { path: '/harvest-prediction', label: 'Harvest Prediction', icon: CalendarClock },
  { path: '/loss-estimation', label: 'Loss Estimation', icon: TrendingDown },
  { path: '/mandi', label: 'Market / Mandi', icon: Store },
  { path: '/recommendations', label: 'Recommendations', icon: Award },
  { path: '/routes', label: 'Route & Transport', icon: Truck },
  { path: '/soil-health', label: 'Soil Health', icon: Layers },
  { path: '/profile', label: 'Profile', icon: User },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#063D2E] text-white select-none">
      {/* Brand */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#075B3C] border border-white/15 flex items-center justify-center shrink-0">
            <Leaf className="w-5 h-5 text-[#EAF6EE]" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="text-base font-bold tracking-tight block leading-none">CropFlow</span>
              <span className="text-[10px] text-[#EAF6EE]/70 uppercase tracking-wider">Agri Intelligence</span>
            </div>
          )}
        </div>

        {/* Desktop collapse toggle */}
        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-lg text-[#EAF6EE]/70 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        {/* Mobile close button */}
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[#EAF6EE]/70 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            onClick={onCloseMobile}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#075B3C] text-white shadow-xs'
                  : 'text-[#EAF6EE]/80 hover:bg-white/10 hover:text-white'
              } ${collapsed ? 'justify-center px-2' : ''}`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      {!collapsed && (
        <div className="p-4 border-t border-white/10 text-xs text-[#EAF6EE]/60">
          <p className="font-medium text-[#EAF6EE]/85">Karnataka Region</p>
          <p className="mt-0.5">FastAPI + Supabase</p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
