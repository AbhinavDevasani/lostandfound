import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, PackageCheck, PlusCircle, Trash2 } from 'lucide-react';
import { itemsAPI } from '../services/api';
import ItemCard from '../components/ItemCard';
import { StaggerGrid } from '../components/StaggerGrid';
import { SkeletonGrid } from '../components/Skeletons';
import { useMessages } from '../context/MessageContext';
import { getSafeErrorMessage } from '../utils/messages';

export default function MyReportsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [removingId, setRemovingId] = useState('');
  const { notify } = useMessages();

  const loadReports = () => {
    setLoading(true);
    setError('');
    let active = true;
    itemsAPI
      .getMyReports()
      .then((res) => {
        if (active) setItems(res.data.items || []);
      })
      .catch((requestError) => {
        if (active) setError(getSafeErrorMessage(requestError, 'reports'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  };

  useEffect(() => loadReports(), []);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove "${item.itemName}" from your reports? It will no longer appear in public listings.`)) return;
    setRemovingId(item._id);
    try {
      await itemsAPI.removeMyReport(item._id);
      setItems((current) => current.filter((report) => report._id !== item._id));
      notify.success('The report has been removed.', 'Report Removed');
    } catch (requestError) {
      const message = getSafeErrorMessage(requestError, 'report');
      notify.error(message, 'Unable to Remove Report');
    } finally {
      setRemovingId('');
    }
  };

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
      ) : error ? (
        <div role="alert" className="saas-card p-8 text-center space-y-4">
          <p className="text-sm text-[#DC2626]">{error}</p>
          <button type="button" onClick={loadReports} className="px-4 py-2 rounded-lg bg-[#FF6500] text-white text-sm font-semibold">
            Retry
          </button>
        </div>
      ) : displayed.length === 0 ? (
        <div className="saas-card p-12 text-center text-sm text-[#64748B]">
          No reports found in this filter.
        </div>
      ) : (
        <StaggerGrid className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayed.map((item) => (
            <div key={item._id} className="flex flex-col gap-2">
              <ItemCard item={item} />
              {item.status === 'Reported' && (
                <div className="flex gap-2">
                  <Link
                    to={`/my-reports/${item._id}/edit`}
                    className="flex-1 px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-semibold text-[#1F2937] flex items-center justify-center gap-1.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    disabled={removingId === item._id}
                    onClick={() => handleRemove(item)}
                    className="flex-1 px-3 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 disabled:opacity-60 text-xs font-semibold text-[#DC2626] flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {removingId === item._id ? 'Removing...' : 'Remove'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
