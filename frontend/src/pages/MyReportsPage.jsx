import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageCheck, PlusCircle } from 'lucide-react';
import { itemsAPI } from '../services/api';
import ItemCard from '../components/ItemCard';
import { StaggerGrid } from '../components/StaggerGrid';
import { SkeletonGrid } from '../components/Skeletons';

export default function MyReportsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let active = true;
    itemsAPI
      .getMyReports()
      .then((res) => {
        if (active) setItems(res.data.items || []);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const displayed =
    filter === 'all' ? items : items.filter((item) => item.reportType === filter);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937]">My Reports</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Track the status of all lost and found items you have reported.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-white p-1 rounded-lg border border-[#E5E7EB]">
            {[
              { value: 'all', label: `All (${items.length})` },
              { value: 'lost', label: 'Lost' },
              { value: 'found', label: 'Found' },
            ].map((tab) => (
              <button
                key={tab.value}
                onClick={() => setFilter(tab.value)}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  filter === tab.value ? 'bg-[#FF6500] text-white' : 'text-[#64748B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Link
            to="/report-lost"
            className="px-3.5 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Report Lost
          </Link>
          <Link
            to="/report-found"
            className="px-3.5 py-2 rounded-lg bg-white border border-[#E5E7EB] hover:bg-gray-50 text-[#1F2937] text-xs font-semibold flex items-center gap-1.5"
          >
            <PackageCheck className="w-3.5 h-3.5 text-[#16A34A]" />
            Report Found
          </Link>
        </div>
      </div>

      {loading ? (
        <SkeletonGrid count={4} columns="grid sm:grid-cols-2 lg:grid-cols-4 gap-5" />
      ) : displayed.length === 0 ? (
        <div className="saas-card p-12 text-center text-sm text-[#64748B]">
          No reports found in this filter.
        </div>
      ) : (
        <StaggerGrid className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayed.map((item) => (
            <ItemCard key={item._id} item={item} />
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
