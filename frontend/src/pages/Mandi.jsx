import { useEffect, useState, useCallback, useMemo } from 'react';
import { Store, Search, Download } from 'lucide-react';
import { Card } from '../components/common/Card';
import Button from '../components/common/Button';
import { Input, Select } from '../components/common/FormFields';
import Table from '../components/common/Table';
import { ConfirmDialog } from '../components/common/Modal';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/common/States';
import { PageHeader } from '../components/common/PageHeader';
import { getMarkets, getMarketPrices, importMandiPrices } from '../services/mandiService';

export default function Mandi() {
  const [markets, setMarkets] = useState([]);
  const [prices, setPrices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMarket, setSelectedMarket] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [marketsRes, pricesRes] = await Promise.allSettled([getMarkets(), getMarketPrices()]);

    const errors = [];
    if (marketsRes.status === 'fulfilled') {
      setMarkets(marketsRes.value);
    } else {
      errors.push(`Markets: ${marketsRes.reason?.message || 'Failed to load'}`);
    }

    if (pricesRes.status === 'fulfilled') {
      setPrices(pricesRes.value);
    } else {
      errors.push(`Market Prices: ${pricesRes.reason?.message || 'Failed to load'}`);
    }

    if (errors.length > 0) {
      setError(errors.join(' | '));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleImport = async () => {
    setImporting(true);
    setImportMessage(null);
    try {
      const res = await importMandiPrices();
      setImportMessage(res.message || 'AGMARKNET mandi price import completed.');
      setConfirmOpen(false);
      await loadData();
    } catch (err) {
      setError(`Import failed: ${err.message}`);
      setConfirmOpen(false);
    } finally {
      setImporting(false);
    }
  };

  const marketMap = useMemo(() => {
    return markets.reduce((acc, m) => {
      acc[String(m.id)] = m.markets_name || m.name || m.market_name || m.location || `Market ${m.id}`;
      return acc;
    }, {});
  }, [markets]);

  const filteredPrices = useMemo(() => {
    return prices.filter((p) => {
      const matchesSearch =
        !searchQuery ||
        String(p.commodity || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(p.variety || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesMarket =
        !selectedMarket || String(p.market_id) === selectedMarket;
      return matchesSearch && matchesMarket;
    });
  }, [prices, searchQuery, selectedMarket]);

  const columns = [
    {
      key: 'commodity',
      label: 'Commodity',
      render: (val, row) => (
        <div>
          <span className="font-semibold text-[#075B3C]">{val || '—'}</span>
          {row.variety && <span className="block text-xs text-gray-500">{row.variety}</span>}
        </div>
      ),
    },
    {
      key: 'market_id',
      label: 'APMC Market',
      render: (val, row) => marketMap[String(val)] || row.market_name || val || '—',
    },
    {
      key: 'modal_price_per_quintal',
      label: 'Modal (₹/qtl)',
      render: (val) => <span className="font-bold text-[#075B3C]">{val !== null && val !== undefined ? `₹${val}` : '—'}</span>,
    },
    {
      key: 'min_price_per_quintal',
      label: 'Min (₹/qtl)',
      render: (val) => (val !== null && val !== undefined ? `₹${val}` : '—'),
    },
    {
      key: 'max_price_per_quintal',
      label: 'Max (₹/qtl)',
      render: (val) => (val !== null && val !== undefined ? `₹${val}` : '—'),
    },
    {
      key: 'grade',
      label: 'Grade',
      render: (val) => (val ? <StatusBadge variant="neutral">{val}</StatusBadge> : '—'),
    },
    { key: 'arrival_date', label: 'Arrival Date' },
    { key: 'source', label: 'Source' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Karnataka APMC Mandi Prices"
        description="Monitor market prices across Karnataka APMC mandis."
        actions={
          <Button variant="secondary" onClick={() => setConfirmOpen(true)} disabled={importing} loading={importing}>
            <Download className="w-4 h-4" />
            {importing ? 'Importing...' : 'Import AGMARKNET Prices'}
          </Button>
        }
      />

      {importing && (
        <div className="p-3 rounded-lg bg-[#EAF6EE] border border-[#075B3C]/20 text-sm text-[#075B3C]">
          Fetching Karnataka APMC market prices... Please wait.
        </div>
      )}

      {importMessage && (
        <div className="p-3 rounded-lg bg-[#EAF6EE] border border-[#075B3C]/20 text-sm text-[#075B3C]">
          {importMessage}
        </div>
      )}

      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="relative">
            <Input
              placeholder="Search commodity or variety..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5 pointer-events-none" />
          </div>
          <Select
            value={selectedMarket}
            onChange={(e) => setSelectedMarket(e.target.value)}
            placeholder="All APMC Markets"
            options={markets.map((m) => ({
              value: String(m.id),
              label: m.markets_name || m.name || m.market_name || m.location || `Market ${m.id}`,
            }))}
          />
        </div>
      </Card>

      {loading ? (
        <LoadingState message="Loading mandi markets and prices..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : filteredPrices.length === 0 ? (
        <EmptyState
          icon={Store}
          title="No mandi price records available."
          description="Try clearing your search filters or import latest AGMARKNET prices."
        />
      ) : (
        <Card padding="p-0">
          <Table columns={columns} data={filteredPrices} />
        </Card>
      )}

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleImport}
        loading={importing}
        title="Confirm AGMARKNET Price Import"
        message="Importing mandi prices will fetch records from AGMARKNET (data.gov.in) and may add or update records in the existing Supabase database. Do you want to proceed?"
        confirmText="Yes, Import Prices"
      />
    </div>
  );
}
