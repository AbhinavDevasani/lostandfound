import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Tag } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { resolveImageUrl } from '../services/api';
import { formatCategoryLabel, formatDateTime } from '../utils/constants';

export default function ItemCard({ item }) {
  const primaryImage = item.images?.[0]?.url ? resolveImageUrl(item.images[0].url) : null;
  const isLost = item.reportType === 'lost';

  return (
    <div className="saas-card overflow-hidden flex flex-col h-full hover:shadow-md transition-shadow">
      <Link to={`/items/${item._id}`} className="relative h-44 bg-gray-100 overflow-hidden block border-b border-[#E5E7EB]">
        {primaryImage ? (
          <img
            src={primaryImage}
            alt={item.itemName}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#64748B] gap-1.5">
            <Tag className="w-7 h-7 opacity-40" />
            <span className="text-xs">No Image Provided</span>
          </div>
        )}

        <div className="absolute top-2.5 left-2.5">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${
              isLost ? 'bg-[#DC2626] text-white' : 'bg-[#16A34A] text-white'
            }`}
          >
            {item.reportType}
          </span>
        </div>

        <div className="absolute top-2.5 right-2.5">
          <StatusBadge status={item.status} size="xs" />
        </div>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#1F2937] line-clamp-1">{item.itemName}</h3>
          <p className="text-xs text-[#64748B] mt-0.5">{formatCategoryLabel(item.category)}</p>

          <div className="mt-2.5 space-y-1 text-xs text-[#64748B]">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              <span className="truncate">{item.location}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              <span>{formatDateTime(item.timestamp)}</span>
            </div>
          </div>
        </div>

        <Link
          to={`/items/${item._id}`}
          className="w-full py-2 px-3 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold text-center transition-colors block"
        >
          View Details
        </Link>
      </div>
    </div>
  );
}
