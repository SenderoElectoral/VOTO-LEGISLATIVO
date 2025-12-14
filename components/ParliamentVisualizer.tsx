import React, { useMemo } from 'react';
import { User, Vote, VoteOption } from '../types';

interface ParliamentVisualizerProps {
  users: User[];
  votes: Vote[];
  totalSeats: number;
}

const ParliamentVisualizer: React.FC<ParliamentVisualizerProps> = ({ users, votes, totalSeats }) => {
  
  // Create an array of individual seats to render
  const seatsData = useMemo(() => {
    const seatsDisplay: { id: string; color: string; tooltip: string }[] = [];
    
    // We only care about legislators
    const legislators = users.filter(u => u.role !== 'ADMIN');

    legislators.forEach(user => {
      const userVote = votes.find(v => v.userId === user.id);
      
      let colorClass = "bg-slate-600"; // Default / Not voted
      if (userVote) {
        switch (userVote.option) {
          case VoteOption.FOR:
            colorClass = "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]";
            break;
          case VoteOption.AGAINST:
            colorClass = "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]";
            break;
          case VoteOption.ABSTAIN:
            colorClass = "bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.6)]";
            break;
        }
      }

      for (let i = 0; i < user.seats; i++) {
        seatsDisplay.push({
          id: `${user.id}-${i}`,
          color: colorClass,
          tooltip: `${user.name} (${user.party}) - ${userVote?.option || 'Sin Voto'}`
        });
      }
    });

    return seatsDisplay;
  }, [users, votes]);

  return (
    <div className="w-full flex flex-col items-center">
      <h3 className="text-sm font-semibold text-slate-400 mb-4 uppercase tracking-wider">Hemiciclo ({seatsData.length} Escaños)</h3>
      
      <div className="flex flex-wrap justify-center gap-1.5 max-w-3xl p-6 bg-slate-900 rounded-xl border border-slate-800 shadow-inner">
        {seatsData.map((seat) => (
          <div
            key={seat.id}
            title={seat.tooltip}
            className={`w-3 h-3 rounded-full transition-all duration-300 ${seat.color}`}
          />
        ))}
        {seatsData.length === 0 && (
          <p className="text-slate-500 italic">No hay escaños registrados.</p>
        )}
      </div>

      <div className="flex gap-6 mt-4 text-xs text-slate-400">
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-green-500"></div> A Favor</div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500"></div> En Contra</div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-yellow-500"></div> Abstención</div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-slate-600"></div> Pendiente</div>
      </div>
    </div>
  );
};

export default ParliamentVisualizer;