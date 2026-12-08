import React from 'react';

const STATUS_STYLES = {
  Reported: 'bg-gray-100 text-gray-700 border-gray-200',
  'Potential Match': 'bg-orange-50 text-[#FF6500] border-orange-200',
  'Verification Pending': 'bg-amber-50 text-amber-700 border-amber-200',
  'Verification Passed': 'bg-green-50 text-[#16A34A] border-green-200',
  'Admin Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Handover Scheduled': 'bg-orange-50 text-[#EA580C] border-orange-200',
  Recovered: 'bg-green-50 text-[#16A34A] border-green-200',
  Rejected: 'bg-red-50 text-[#DC2626] border-red-200',
  Passed: 'bg-green-50 text-[#16A34A] border-green-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Failed: 'bg-red-50 text-[#DC2626] border-red-200',
  'Not Started': 'bg-gray-100 text-gray-500 border-gray-200',
};

export default function StatusBadge({ status, size = 'sm' }) {
  const style = STATUS_STYLES[status] || 'bg-gray-100 text-gray-700 border-gray-200';
  const sizeCls = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  return (
    <span className={`inline-flex items-center font-medium rounded-full border ${style} ${sizeCls}`}>
      {status || 'Unknown'}
    </span>
  );
}
