import React from 'react';
import { Link } from 'react-router-dom';
import AccountLayout from '../components/AccountLayout';
import { usePreferences } from '../context/PreferencesContext';

export default function Notifications() {
  const { alerts, label } = usePreferences();
  return <AccountLayout title="Thông báo">
    <div className="account-card divide-y">
      {alerts.length ? alerts.map(item => <Link className="block py-3" key={item.id} to={item.path}>
        {label(item.key)}
      </Link>) : <p>Chưa có thông báo trong phiên này.</p>}
    </div>
  </AccountLayout>;
}
