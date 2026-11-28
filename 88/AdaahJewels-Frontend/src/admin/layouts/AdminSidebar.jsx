import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  List,
  ShoppingCart,
  Users,
  Ticket,
  Image,
  MessageSquare,
  Boxes,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const menuItems = [
  { label: 'Dashboard',    icon: LayoutDashboard, path: '/admin/dashboard' },
  { label: 'Products',     icon: Package,         path: '/admin/products' },
  { label: 'Categories',   icon: List,            path: '/admin/categories' },
  { label: 'Orders',       icon: ShoppingCart,    path: '/admin/orders' },
  { label: 'Customers',    icon: Users,           path: '/admin/customers' },
  { label: 'Coupons',      icon: Ticket,          path: '/admin/coupons' },
  { label: 'Banners',      icon: Image,           path: '/admin/banners' },
  { label: 'Testimonials', icon: MessageSquare,   path: '/admin/testimonials' },
  { label: 'Inventory',    icon: Boxes,           path: '/admin/inventory' },
  { label: 'Reports',      icon: BarChart3,       path: '/admin/reports' },
  { label: 'Settings',     icon: Settings,        path: '/admin/settings' },
];

export const AdminSidebar = () => {
  const { sidebarCollapsed, toggleSidebar } = useTheme();
  const location = useLocation();

  return (
    <aside
      className={`${sidebarCollapsed ? 'w-[72px]' : 'w-64'} flex flex-col flex-shrink-0 transition-all duration-300 select-none z-30`}
      style={{
        background: '#181514',
        borderRight: '1px solid rgba(255,255,255,0.07)',
        height: '100vh',
        position: 'sticky',
        top: 0,
      }}
    >
      {/* Brand Header */}
      <div
        className="flex items-center justify-between px-4 py-4"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', minHeight: '68px' }}
      >
        {!sidebarCollapsed ? (
          <div className="flex items-center gap-3 overflow-hidden min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
              style={{ background: '#FFF9F0', border: '1px solid #D6AE65', padding: '2px' }}
            >
              <img
                src="/images/brand/shingarvi-mark.png"
                alt="SHINGARVI"
                className="w-full h-full object-contain"
                onError={e => { e.currentTarget.style.display = 'none'; }}
              />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm tracking-wider leading-none truncate" style={{ color: '#FFF9F0' }}>
                SHINGARVI
              </p>
              <p className="text-[10px] tracking-widest uppercase mt-0.5 font-semibold" style={{ color: '#D6AE65' }}>
                Admin Panel
              </p>
            </div>
          </div>
        ) : (
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center mx-auto overflow-hidden"
            style={{ background: '#FFF9F0', border: '1px solid #D6AE65', padding: '2px' }}
          >
            <img
              src="/images/brand/shingarvi-mark.png"
              alt="SHINGARVI"
              className="w-full h-full object-contain"
              onError={e => { e.currentTarget.style.display = 'none'; }}
            />
          </div>
        )}

        {!sidebarCollapsed && (
          <button
            onClick={toggleSidebar}
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-all flex-shrink-0 ml-2"
            style={{
              background: 'rgba(255,255,255,0.06)',
              color: '#C7BEB5',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.14)'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.color = '#C7BEB5'; }}
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2.5 py-4 space-y-0.5 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.path ||
            (item.path !== '/admin/dashboard' && location.pathname.startsWith(item.path));

          return (
            <Link
              key={item.path}
              to={item.path}
              title={sidebarCollapsed ? item.label : undefined}
              className={`flex items-center gap-3 rounded-xl transition-all duration-200 ${
                sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'
              }`}
              style={
                isActive
                  ? {
                      background: 'linear-gradient(135deg, #70243A 0%, #852C45 100%)',
                      color: '#FFFFFF',
                      boxShadow: '0 3px 10px rgba(112, 36, 58, 0.40)',
                      borderLeft: sidebarCollapsed ? undefined : '3px solid #D6AE65',
                      paddingLeft: sidebarCollapsed ? undefined : 'calc(0.75rem - 3px)',
                    }
                  : { color: '#B8B0A8' }
              }
              onMouseEnter={e => {
                if (!isActive) {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                  e.currentTarget.style.color = '#FFFFFF';
                }
              }}
              onMouseLeave={e => {
                if (!isActive) {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = '#B8B0A8';
                }
              }}
            >
              <Icon
                className="w-4 h-4 flex-shrink-0"
                style={{ color: isActive ? '#D6AE65' : 'inherit' }}
              />
              {!sidebarCollapsed && (
                <span className="text-sm font-medium tracking-wide">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div
        className="px-4 py-3.5 flex items-center justify-center"
        style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
      >
        {!sidebarCollapsed ? (
          <p className="text-[10px] uppercase tracking-widest font-medium" style={{ color: '#6B6460' }}>
            © 2026 SHINGARVI
          </p>
        ) : (
          <button
            onClick={toggleSidebar}
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-all"
            style={{ background: 'rgba(255,255,255,0.06)', color: '#C7BEB5' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.14)'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.color = '#C7BEB5'; }}
            aria-label="Expand sidebar"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </aside>
  );
};

export default AdminSidebar;
