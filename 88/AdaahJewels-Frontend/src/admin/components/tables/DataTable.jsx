import { ChevronLeft, ChevronRight, Edit, Trash2 } from 'lucide-react';

export const DataTable = ({
  columns,
  data,
  loading = false,
  onEdit,
  onDelete,
  onPageChange,
  currentPage = 1,
  totalPages = 1,
  searchTerm = '',
  onSearchChange,
}) => {
  return (
    <div className="space-y-4">
      {/* Search Bar */}
      {onSearchChange && (
        <div className="flex gap-4">
          <input
            type="text"
            placeholder="Search records…"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="flex-1 px-4 py-2.5 border border-[#ECE5DB] rounded-xl bg-white text-[#1E1B1A] placeholder-[#776C65] focus:outline-none focus:ring-2 focus:ring-[#D6AE65] transition shadow-xs text-sm"
          />
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto bg-white rounded-2xl shadow-xs border border-[#ECE5DB]">
        <table className="w-full text-left">
          <thead className="bg-[#F8F6F2] border-b border-[#ECE5DB]">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className="px-6 py-3.5 text-xs font-bold text-[#584E49] uppercase tracking-wider"
                >
                  {column.label}
                </th>
              ))}
              <th className="px-6 py-3.5 text-xs font-bold text-[#584E49] uppercase tracking-wider text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE1]">
            {loading ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-6 py-12 text-center">
                  <div className="flex justify-center items-center gap-2">
                    <div className="w-8 h-8 border-2 border-[#E8E0D5] border-t-[#70243A] rounded-full animate-spin"></div>
                  </div>
                </td>
              </tr>
            ) : data?.length > 0 ? (
              data.map((row, idx) => (
                <tr
                  key={row.id || idx}
                  className="hover:bg-[#FCFAF7] transition-colors"
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className="px-6 py-4 text-sm text-[#1E1B1A]"
                    >
                      {column.render ? column.render(row[column.key], row) : row[column.key]}
                    </td>
                  ))}
                  <td className="px-6 py-4 text-sm text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {onEdit && (
                        <button
                          onClick={() => onEdit(row)}
                          className="text-[#70243A] hover:bg-[#F4E4E9] p-1.5 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          onClick={() => onDelete(row)}
                          className="text-[#9B1C1C] hover:bg-[#FDF2F2] p-1.5 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-6 py-10 text-center text-xs text-[#776C65]"
                >
                  No data found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && onPageChange && (
        <div className="flex items-center justify-between px-2 pt-2">
          <p className="text-xs text-[#776C65]">
            Page <span className="font-bold text-[#1E1B1A]">{currentPage}</span> of <span className="font-bold text-[#1E1B1A]">{totalPages}</span>
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-2 rounded-xl border border-[#ECE5DB] bg-white text-[#1E1B1A] hover:bg-[#FAF6EE] disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="p-2 rounded-xl border border-[#ECE5DB] bg-white text-[#1E1B1A] hover:bg-[#FAF6EE] disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataTable;
