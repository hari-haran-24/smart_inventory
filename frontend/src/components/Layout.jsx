import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import SimulationWidget from './SimulationWidget';

export default function Layout() {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <Outlet />
      </main>
      <SimulationWidget />
    </div>
  );
}
