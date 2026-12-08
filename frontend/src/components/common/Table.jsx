export default function Table({ columns = [], data = [], keyField = 'id', emptyMessage = 'No records available.' }) {
  if (!data || data.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-[#17231D]/60 border border-gray-200 rounded-xl bg-gray-50/40">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-[#F7F9F7]">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#17231D]/70 whitespace-nowrap"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {data.map((row, idx) => (
            <tr key={row[keyField] ?? idx} className="hover:bg-[#F7F9F7]/70 transition-colors">
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-3 text-[#17231D] whitespace-nowrap">
                  {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
