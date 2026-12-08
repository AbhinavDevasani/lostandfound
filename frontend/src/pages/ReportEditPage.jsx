import React from 'react';
import { useParams } from 'react-router-dom';
import ReportForm from '../components/ReportForm';

export default function ReportEditPage() {
  const { id } = useParams();
  return <ReportForm itemId={id} />;
}
