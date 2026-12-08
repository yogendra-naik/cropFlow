import { useLocation, Link } from 'react-router-dom';
import { Menu, MapPin, Bell, User, ChevronRight } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';

export default function TopNav({ onOpenMobile, selectedLocation }) {
  const location = useLocation();
  const currentNav = NAV_ITEMS.find((item) => item.path === location.pathname) || {
    label: 'CropFlow',
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="lg:hidden p-2 rounded-lg text-[#17231D] hover:bg-gray-100 cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-[#17231D]/55">
            <Link to="/" className="hover:text-[#075B3C]">
              CropFlow
            </Link>
            {location.pathname !== '/' && (
              <>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="text-[#17231D]/80 font-medium truncate">{currentNav.label}</span>
              </>
            )}
          </div>
          <h2 className="text-base font-semibold text-[#17231D] truncate leading-tight">
            {currentNav.label}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {selectedLocation && (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF6EE] text-[#075B3C] text-xs font-medium">
            <MapPin className="w-3.5 h-3.5" />
            <span>{selectedLocation}</span>
          </div>
        )}

        <div
          className="p-2 rounded-lg text-[#17231D]/60 bg-[#F7F9F7]"
          title="No active notifications"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
        </div>

        <Link
          to="/profile"
          className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg border border-gray-200 hover:bg-[#F7F9F7] transition-colors"
        >
          <div className="w-6 h-6 rounded-full bg-[#075B3C] text-white flex items-center justify-center">
            <User className="w-3.5 h-3.5" />
          </div>
          <span className="hidden sm:inline text-xs font-medium text-[#17231D]">Profile</span>
        </Link>
      </div>
    </header>
  );
}
