import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, MapPin, Search, X } from 'lucide-react';
import { itemsAPI } from '../services/api';
import ItemCard from '../components/ItemCard';
import { StaggerGrid } from '../components/StaggerGrid';
import { SkeletonGrid } from '../components/Skeletons';
import { CATEGORIES } from '../utils/constants';

const PAGE_SIZE = 8;

export default function ExploreItemsPage() {
  const [searchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState({
    q: initialQ,
    reportType: 'all',
    category: 'all',
    location: '',
    status: 'all',
  });

  const fetchItems = async (currentFilters = filters) => {
    setLoading(true);
    try {
      const params = { limit: 60 };
      if (currentFilters.q) params.q = currentFilters.q;
      if (currentFilters.reportType !== 'all') params.reportType = currentFilters.reportType;
      if (currentFilters.category !== 'all') params.category = currentFilters.category;
      if (currentFilters.location) params.location = currentFilters.location;
      if (currentFilters.status !== 'all') params.status = currentFilters.status;

      const res = await itemsAPI.getAll(params);
      setItems(res.data.items || []);
      setVisibleCount(PAGE_SIZE);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems({ ...filters, q: initialQ });
  }, [initialQ]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchItems();
  };

  const resetFilters = () => {
    const clean = { q: '', reportType: 'all', category: 'all', location: '', status: 'all' };
    setFilters(clean);
    fetchItems(clean);
  };

  const visibleItems = items.slice(0, visibleCount);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937]">Explore Lost &amp; Found Items</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Find misplaced items or verify if someone turned in your lost belonging.
          </p>
        </div>

        <div className="flex bg-white p-1 rounded-lg border border-[#E5E7EB] self-start">
          {[
            { value: 'all', label: 'All' },
            { value: 'lost', label: 'Lost' },
            { value: 'found', label: 'Found' },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                const updated = { ...filters, reportType: tab.value };
                setFilters(updated);
                fetchItems(updated);
              }}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                filters.reportType === tab.value
                  ? 'bg-[#FF6500] text-white'
                  : 'text-[#64748B] hover:text-[#1F2937]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar inspired by BidHub Screenshot 3 */}
      <form onSubmit={handleSearch} className="grid sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="relative lg:col-span-4">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            placeholder="Search lost & found items..."
            className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
          />
        </div>

        <select
          value={filters.category}
          onChange={(e) => {
            const updated = { ...filters, category: e.target.value };
            setFilters(updated);
            fetchItems(updated);
          }}
          className="lg:col-span-2 px-3 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
        >
          <option value="all">Category: All</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <div className="relative lg:col-span-2">
          <MapPin className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
          <input
            type="text"
            value={filters.location}
            onChange={(e) => setFilters({ ...filters, location: e.target.value })}
            placeholder="Location..."
            className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
          />
        </div>

        <select
          value={filters.status}
          onChange={(e) => {
            const updated = { ...filters, status: e.target.value };
            setFilters(updated);
            fetchItems(updated);
          }}
          className="lg:col-span-2 px-3 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
        >
          <option value="all">Status: All</option>
          <option value="Reported">Reported</option>
          <option value="Potential Match">Potential Match</option>
          <option value="Verification Pending">Verification Pending</option>
          <option value="Handover Scheduled">Handover Scheduled</option>
          <option value="Recovered">Recovered</option>
        </select>

        <div className="lg:col-span-2 flex gap-2">
          <button
            type="submit"
            className="flex-1 py-2.5 px-3 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Filter className="w-4 h-4" />
            Filter
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="p-2.5 rounded-lg bg-white border border-[#E5E7EB] hover:bg-gray-50 text-[#64748B] cursor-pointer"
            title="Clear filters"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </form>

      {/* Responsive 4-Column Grid */}
      {loading ? (
        <SkeletonGrid count={8} columns="grid sm:grid-cols-2 lg:grid-cols-4 gap-5" />
      ) : items.length === 0 ? (
        <div className="saas-card p-12 text-center text-[#64748B] text-sm">
          No items match your current filters. Try clearing filters or reporting a new item.
        </div>
      ) : (
        <>
          <StaggerGrid className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleItems.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </StaggerGrid>

          {visibleCount < items.length && (
            <div className="text-center pt-2">
              <button
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="px-6 py-2.5 rounded-lg bg-white border border-[#E5E7EB] hover:bg-gray-50 text-sm font-semibold text-[#1F2937] cursor-pointer"
              >
                Load More Items ({items.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
