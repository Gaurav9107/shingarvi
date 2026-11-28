import { useState, useEffect } from 'react';
import {
  DollarSign,
  ShoppingCart,
  Package,
  Users,
  AlertTriangle,
  Clock,
  TrendingUp,
  RefreshCw,
  ArrowUpRight,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import AdminLayout from '../layouts/AdminLayout';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import {
  getDashboardSummary,
  getTopProducts,
  getRecentOrders,
} from '../services/dashboardService';

const statusBadgeConfig = {
  pending: {
    bg: '#FEF7E6',
    border: '#FADDA8',
    text: '#8F5D0A',
    label: 'Pending',
  },
  confirmed: {
    bg: '#EEF2FB',
    border: '#CDDCF7',
    text: '#2A4B8D',
    label: 'Confirmed',
  },
  processing: {
    bg: '#F4E4E9',
    border: '#E8CBD4',
    text: '#70243A',
    label: 'Processing',
  },
  shipped: {
    bg: '#EBF4FF',
    border: '#C3DAFE',
    text: '#2B50ED',
    label: 'Shipped',
  },
  delivered: {
    bg: '#EAF5ED',
    border: '#C6E7CE',
    text: '#1E6B37',
    label: 'Delivered',
  },
  cancelled: {
    bg: '#FDF0F0',
    border: '#F7C8C8',
    text: '#A82222',
    label: 'Cancelled',
  },
};

const StatCard = ({ icon: Icon, label, value, iconBg, sub, subAccent }) => (
  <div
    className="bg-white rounded-2xl p-6 border transition-all duration-200 hover:shadow-md"
    style={{ borderColor: '#ECE5DB', boxShadow: '0 1px 3px rgba(36, 32, 30, 0.04)' }}
  >
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#776C65] mb-2">
          {label}
        </p>
        <p className="text-3xl font-display font-bold text-[#1E1B1A]">
          {value}
        </p>
        {sub && (
          <p
            className="text-xs font-semibold mt-2.5 flex items-center gap-1"
            style={{ color: subAccent || '#D6AE65' }}
          >
            {sub}
          </p>
        )}
      </div>
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm"
        style={{ background: iconBg }}
      >
        <Icon className="w-5 h-5 text-white" />
      </div>
    </div>
  </div>
);

const SkeletonCard = () => (
  <div className="bg-white rounded-2xl p-6 border border-[#ECE5DB] animate-pulse">
    <div className="flex items-start justify-between">
      <div className="space-y-3 w-3/4">
        <div className="h-3 bg-[#EAE3D9] rounded w-1/2" />
        <div className="h-7 bg-[#EAE3D9] rounded w-3/4" />
      </div>
      <div className="w-12 h-12 bg-[#EAE3D9] rounded-xl" />
    </div>
  </div>
);

export const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadDashboardData = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const [summaryData, productsData, ordersData] = await Promise.all([
        getDashboardSummary().catch(() => ({})),
        getTopProducts(5).catch(() => []),
        getRecentOrders(8).catch(() => []),
      ]);

      setSummary(summaryData || {});
      setTopProducts(Array.isArray(productsData) ? productsData : []);
      setRecentOrders(Array.isArray(ordersData) ? ordersData : []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const s = summary || {};

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Page Heading & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-[#1E1B1A]">
              Store Dashboard
            </h1>
            <p className="text-sm text-[#776C65] mt-0.5">
              Performance metrics, sales overview, and recent activity
            </p>
          </div>

          <button
            onClick={() => loadDashboardData(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-[#ECE5DB] text-[#1E1B1A] hover:bg-[#F5EBDD] transition-colors shadow-xs disabled:opacity-60 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#70243A]' : 'text-[#776C65]'}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
          </button>
        </div>

        {error && <ErrorAlert message={error} onClose={() => setError(null)} />}

        {/* Operational Attention Banner */}
        {!loading && (Number(s.PendingOrders || 0) > 0 || Number(s.LowStockProducts || 0) > 0) && (
          <div
            className="rounded-2xl p-4.5 flex items-center justify-between flex-wrap gap-3 border shadow-xs"
            style={{ background: '#FFFDF7', borderColor: '#F5E199' }}
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#FEF7E6] flex items-center justify-center text-[#8F5D0A]">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <p className="text-sm font-medium text-[#5C4505]">
                {Number(s.PendingOrders || 0) > 0 && (
                  <span className="font-bold">{s.PendingOrders} order{s.PendingOrders > 1 ? 's' : ''} awaiting fulfillment</span>
                )}
                {Number(s.PendingOrders || 0) > 0 && Number(s.LowStockProducts || 0) > 0 && ' · '}
                {Number(s.LowStockProducts || 0) > 0 && (
                  <span>{s.LowStockProducts} product{s.LowStockProducts > 1 ? 's' : ''} low on stock</span>
                )}
              </p>
            </div>
            <Link
              to="/admin/orders"
              className="text-xs font-bold text-[#70243A] hover:underline flex items-center gap-1"
            >
              Review pending orders <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Primary KPI Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {loading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : (
            <>
              <StatCard
                icon={DollarSign}
                label="Total Revenue"
                value={`₹${parseFloat(s.TotalRevenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`}
                iconBg="linear-gradient(135deg, #70243A 0%, #964A66 100%)"
                sub="Completed & confirmed sales"
                subAccent="#70243A"
              />
              <StatCard
                icon={ShoppingCart}
                label="Total Orders"
                value={Number(s.TotalOrders || 0).toLocaleString('en-IN')}
                iconBg="linear-gradient(135deg, #D6AE65 0%, #B98D45 100%)"
                sub={s.PendingOrders ? `${s.PendingOrders} pending fulfillment` : 'All orders processed'}
                subAccent={s.PendingOrders ? '#8F5D0A' : '#1E6B37'}
              />
              <StatCard
                icon={Package}
                label="Active Products"
                value={Number(s.TotalProducts || 0).toLocaleString('en-IN')}
                iconBg="linear-gradient(135deg, #2D4875 0%, #4669A3 100%)"
                sub={s.LowStockProducts ? `${s.LowStockProducts} low in stock` : 'Healthy inventory'}
                subAccent={s.LowStockProducts ? '#8F5D0A' : '#1E6B37'}
              />
              <StatCard
                icon={Users}
                label="Registered Customers"
                value={Number(s.TotalCustomers || 0).toLocaleString('en-IN')}
                iconBg="linear-gradient(135deg, #2A5A44 0%, #3C7D5F 100%)"
                sub="Verified client accounts"
                subAccent="#1E6B37"
              />
            </>
          )}
        </div>

        {/* Recent Orders & Top Products Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Orders Table (2 Cols) */}
          <div
            className="lg:col-span-2 bg-white rounded-2xl border overflow-hidden shadow-xs"
            style={{ borderColor: '#ECE5DB' }}
          >
            <div
              className="px-6 py-4.5 border-b flex items-center justify-between"
              style={{ borderColor: '#ECE5DB', background: '#FFFFFF' }}
            >
              <div>
                <h2 className="text-base font-display font-bold text-[#1E1B1A]">
                  Recent Orders
                </h2>
                <p className="text-xs text-[#776C65] mt-0.5">Latest transactions placed in your store</p>
              </div>
              <Link
                to="/admin/orders"
                className="text-xs font-bold text-[#70243A] hover:text-[#964A66] transition-colors inline-flex items-center gap-1"
              >
                View all orders <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead style={{ background: '#F8F6F2', borderBottom: '1px solid #ECE5DB' }}>
                  <tr>
                    <th className="px-6 py-3.5 text-xs font-bold text-[#584E49] uppercase tracking-wider">Order</th>
                    <th className="px-6 py-3.5 text-xs font-bold text-[#584E49] uppercase tracking-wider">Customer</th>
                    <th className="px-6 py-3.5 text-xs font-bold text-[#584E49] uppercase tracking-wider">Amount</th>
                    <th className="px-6 py-3.5 text-xs font-bold text-[#584E49] uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3.5 text-xs font-bold text-[#584E49] uppercase tracking-wider">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE1]">
                  {loading ? (
                    [...Array(4)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td className="px-6 py-4"><div className="h-4 bg-[#EAE3D9] rounded w-16" /></td>
                        <td className="px-6 py-4"><div className="h-4 bg-[#EAE3D9] rounded w-28" /></td>
                        <td className="px-6 py-4"><div className="h-4 bg-[#EAE3D9] rounded w-20" /></td>
                        <td className="px-6 py-4"><div className="h-4 bg-[#EAE3D9] rounded w-16" /></td>
                        <td className="px-6 py-4"><div className="h-4 bg-[#EAE3D9] rounded w-20" /></td>
                      </tr>
                    ))
                  ) : recentOrders.length > 0 ? (
                    recentOrders.map((order) => {
                      const st = (order.OrderStatus || order.status || 'pending').toLowerCase();
                      const cfg = statusBadgeConfig[st] || statusBadgeConfig.pending;
                      const displayAmount = order.TotalAmount || order.totalAmount || 0;
                      const orderNum = order.OrderNumber || order.orderNumber || String(order.OrderId || order.id || '').slice(-6).toUpperCase();

                      return (
                        <tr key={order.OrderId || order.id} className="hover:bg-[#FCFAF7] transition-colors">
                          <td className="px-6 py-3.5 font-mono text-xs font-bold text-[#70243A]">
                            #{orderNum}
                          </td>
                          <td className="px-6 py-3.5 text-xs font-medium text-[#1E1B1A]">
                            <div className="font-semibold">{order.CustomerName || 'Guest User'}</div>
                            {order.CustomerEmail && (
                              <div className="text-[11px] text-[#776C65] truncate max-w-[150px]">
                                {order.CustomerEmail}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-xs font-bold text-[#1E1B1A]">
                            ₹{parseFloat(displayAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-6 py-3.5">
                            <span
                              className="inline-flex items-center px-2.5 py-0.8 rounded-full text-[11px] font-bold border"
                              style={{ background: cfg.bg, borderColor: cfg.border, color: cfg.text }}
                            >
                              {cfg.label}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-xs text-[#776C65] whitespace-nowrap">
                            {order.CreatedAt ? new Date(order.CreatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'Recent'}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="5" className="px-6 py-10 text-center text-xs text-[#776C65]">
                        No orders recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Selling Products (1 Col) */}
          <div
            className="bg-white rounded-2xl border overflow-hidden shadow-xs flex flex-col"
            style={{ borderColor: '#ECE5DB' }}
          >
            <div
              className="px-6 py-4.5 border-b flex items-center justify-between"
              style={{ borderColor: '#ECE5DB', background: '#FFFFFF' }}
            >
              <div>
                <h2 className="text-base font-display font-bold text-[#1E1B1A]">
                  Top Products
                </h2>
                <p className="text-xs text-[#776C65] mt-0.5">Most in-demand jewellery designs</p>
              </div>
              <Link
                to="/admin/products"
                className="text-xs font-bold text-[#70243A] hover:text-[#964A66] transition-colors inline-flex items-center gap-1"
              >
                All products <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-5 flex-1 divide-y divide-[#F0EAE1]">
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <div key={i} className="py-3.5 flex items-center justify-between animate-pulse">
                    <div className="space-y-2 w-2/3">
                      <div className="h-3.5 bg-[#EAE3D9] rounded w-3/4" />
                      <div className="h-3 bg-[#EAE3D9] rounded w-1/2" />
                    </div>
                    <div className="h-4 bg-[#EAE3D9] rounded w-12" />
                  </div>
                ))
              ) : topProducts.length > 0 ? (
                topProducts.map((p, idx) => (
                  <div key={p.ProductId || p.id || idx} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0"
                        style={{ background: '#FAF6EE', color: '#70243A', border: '1px solid #ECE5DB' }}
                      >
                        {idx + 1}
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-xs font-bold text-[#1E1B1A] truncate max-w-[180px]">
                          {p.ProductName || p.name || 'Jewellery Item'}
                        </p>
                        <p className="text-[11px] text-[#776C65]">
                          {p.SalesCount ? `${p.SalesCount} sold` : 'Featured collection'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs font-bold text-[#70243A]">
                        ₹{parseFloat(p.Price || p.price || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-xs text-[#776C65]">
                  No product sales data available.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Dashboard;
