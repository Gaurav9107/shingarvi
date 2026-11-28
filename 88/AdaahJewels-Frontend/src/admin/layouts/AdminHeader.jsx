import { useNavigate } from 'react-router-dom';
import { LogOut, Bell, Menu, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

export const AdminHeader = ({ onMenuToggle }) => {
  const { user, logout } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const initials = user?.name
    ? user.name.slice(0, 2).toUpperCase()
    : user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : 'AD';

  return (
    <header
      className="flex items-center justify-between px-5 sm:px-6 sticky top-0 z-20"
      style={{
        background: '#FFFFFF',
        borderBottom: '1px solid #EAE3D9',
        minHeight: '68px',
        boxShadow: '0 1px 4px rgba(36, 32, 30, 0.05)',
      }}
    >
      {/* Left — mobile toggle + console title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => onMenuToggle?.()}
          className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl transition-colors"
          style={{ color: '#1E1B1A' }}
          onMouseEnter={e => { e.currentTarget.style.background = '#F5EBDD'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
          aria-label="Toggle menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden md:block min-w-0">
          <h2
            className="text-sm font-display font-bold tracking-wide leading-tight truncate"
            style={{ color: '#1E1B1A' }}
          >
            Management Console
          </h2>
          <p className="text-[11px] leading-tight mt-0.5 truncate" style={{ color: '#776C65' }}>
            Fine jewellery inventory, orders & operations
          </p>
        </div>
      </div>

      {/* Right — notifications, user, logout */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notification bell */}
        <button
          className="relative w-9 h-9 flex items-center justify-center rounded-xl transition-colors"
          style={{ color: '#584E49' }}
          onMouseEnter={e => { e.currentTarget.style.background = '#FAF6EE'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell className="w-4.5 h-4.5" />
          <span
            className="absolute top-2 right-2 w-2 h-2 rounded-full"
            style={{ background: '#70243A' }}
            aria-hidden="true"
          />
        </button>

        {/* Divider */}
        <div className="hidden sm:block w-px h-6 bg-[#EAE3D9]" />

        {/* User info */}
        <div className="hidden sm:flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-white flex-shrink-0"
            style={{
              background: 'linear-gradient(135deg, #70243A 0%, #964A66 100%)',
              border: '1.5px solid #D6AE65',
            }}
          >
            {initials}
          </div>
          <div>
            <p
              className="text-xs font-bold leading-tight truncate max-w-[140px]"
              style={{ color: '#1E1B1A' }}
            >
              {user?.name || user?.email || 'Administrator'}
            </p>
            <div className="flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3 h-3" style={{ color: '#D6AE65' }} />
              <span
                className="text-[10px] uppercase tracking-wider font-semibold"
                style={{ color: '#70243A' }}
              >
                Admin
              </span>
            </div>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border"
          style={{
            color: '#9B293F',
            borderColor: 'transparent',
            background: 'transparent',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = '#FDF2F2';
            e.currentTarget.style.borderColor = '#FCA5A5';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.borderColor = 'transparent';
          }}
          title="Sign out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};

export default AdminHeader;
