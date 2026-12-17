import { useState } from 'react';
import Dashboard from './pages/Dashboard';
import Roster from './pages/Roster';
import Employees from './pages/Employees';
import Brands from './pages/Brands';
import Pods from './pages/Pods';
import Availability from './pages/Availabilty';

const PAGES = [
  ['dashboard', 'Dashboard', Dashboard],
  ['roster', 'Roster', Roster],
  ['employees', 'Employees', Employees],
  ['brands', 'Brands', Brands],
  ['pods', 'Pods', Pods],
  ['availability', 'Availability', Availability],
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const Page = PAGES.find(([key]) => key === page)[2];

  return (
    <div>
      <nav style={{ display: 'flex', gap: 8, padding: '10px 20px', background: '#0f5f5a', flexWrap: 'wrap' }}>
        {PAGES.map(([key, title]) => (
          <button
            key={key}
            onClick={() => setPage(key)}
            style={{
              padding: '8px 14px', border: 0, borderRadius: 4, cursor: 'pointer',
              background: page === key ? '#fff' : 'transparent',
              color: page === key ? '#0f5f5a' : '#fff',
            }}
          >
            {title}
          </button>
        ))}
      </nav>
      <Page go={setPage} />
    </div>
  );
}