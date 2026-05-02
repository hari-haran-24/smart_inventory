import { useState, useEffect } from 'react';
import API from '../utils/api';
import { FiPlay, FiSquare, FiActivity } from 'react-icons/fi';

export default function SimulationWidget() {
  const [simulating, setSimulating] = useState(false);
  const [lastSale, setLastSale] = useState(null);

  useEffect(() => {
    let interval;
    if (simulating) {
      interval = setInterval(async () => {
        try {
          const products = (await API.get('/products')).data;
          const available = products.filter(p => p.quantity > 5);
          if (available.length > 0) {
            // Group by category to ensure balance across types
            const byCat = {};
            available.forEach(p => {
              const cat = p.category || 'Uncategorized';
              if (!byCat[cat]) byCat[cat] = [];
              byCat[cat].push(p);
            });

            const categories = Object.keys(byCat);
            const randomCat = categories[Math.floor(Math.random() * categories.length)];
            const catProducts = byCat[randomCat];
            const p = catProducts[Math.floor(Math.random() * catProducts.length)];

            const maxQty = Math.min(p.quantity - 5, 3);
            const qty = Math.floor(Math.random() * maxQty) + 1;
            await API.post(`/products/${p.product_id}/sell`, { quantity: qty });
            
            // Notify other components to refresh their data
            window.dispatchEvent(new CustomEvent('inventory-updated'));
            
            setLastSale({ name: p.name, qty, time: new Date().toLocaleTimeString() });
            setTimeout(() => setLastSale(null), 3000);
          }
        } catch (err) {
          console.error('Simulation error', err);
        }
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [simulating]);

  return (
    <div className={`sim-widget ${simulating ? 'active' : ''}`}>
      {lastSale && (
        <div className="sim-toast">
          <FiActivity /> Sold {lastSale.qty}x {lastSale.name}
        </div>
      )}
      <button 
        className={`sim-toggle ${simulating ? 'stop' : 'start'}`}
        onClick={() => setSimulating(!simulating)}
        title={simulating ? "Stop Auto-Simulation" : "Start Auto-Simulation"}
      >
        {simulating ? <FiSquare /> : <FiPlay />}
        <span>{simulating ? 'Simulating...' : 'Auto-Simulate'}</span>
      </button>
    </div>
  );
}
