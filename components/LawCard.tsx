import React, { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { Law, LawStatus, LawType, User, Vote, VoteOption, UserRole } from '../types';
import ParliamentVisualizer from './ParliamentVisualizer';
import { CheckCircle2, XCircle, AlertCircle, Vote as VoteIcon } from 'lucide-react';

interface LawCardProps {
  law: Law;
  currentUser: User;
  allUsers: User[];
  votes: Vote[]; // All votes for this law
  onVote: (lawId: string, option: VoteOption) => void;
}

const COLORS = {
  [VoteOption.FOR]: '#22c55e',    // Green
  [VoteOption.AGAINST]: '#ef4444', // Red
  [VoteOption.ABSTAIN]: '#eab308', // Yellow
};

const LawCard: React.FC<LawCardProps> = ({ law, currentUser, allUsers, votes, onVote }) => {

  // --- Calculations ---
  const stats = useMemo(() => {
    let votesFor = 0;
    let votesAgainst = 0;
    let votesAbstain = 0;

    votes.forEach(v => {
      const user = allUsers.find(u => u.id === v.userId);
      if (user) {
        if (v.option === VoteOption.FOR) votesFor += user.seats;
        if (v.option === VoteOption.AGAINST) votesAgainst += user.seats;
        if (v.option === VoteOption.ABSTAIN) votesAbstain += user.seats;
      }
    });

    const totalVotes = votesFor + votesAgainst + votesAbstain;
    
    // Threshold calculation
    const thresholdPercentage = law.type === LawType.CONSTITUTIONAL ? 0.75 : 0.50;
    const requiredSeats = law.type === LawType.CONSTITUTIONAL 
        ? Math.ceil(law.totalChamberSeats * 0.75)
        : Math.floor(law.totalChamberSeats * 0.5) + 1;

    return {
      votesFor,
      votesAgainst,
      votesAbstain,
      totalVotes,
      requiredSeats
    };
  }, [votes, allUsers, law]);

  const pieData = [
    { name: VoteOption.FOR, value: stats.votesFor },
    { name: VoteOption.AGAINST, value: stats.votesAgainst },
    { name: VoteOption.ABSTAIN, value: stats.votesAbstain },
  ].filter(d => d.value > 0);

  const userVote = votes.find(v => v.userId === currentUser.id);

  // --- Render Helpers ---
  const getStatusBadge = (status: LawStatus) => {
    switch (status) {
      case LawStatus.APPROVED:
        return <span className="px-3 py-1 rounded-full bg-green-900/50 text-green-400 border border-green-800 text-sm font-bold flex items-center gap-2"><CheckCircle2 size={16} /> APROBADA</span>;
      case LawStatus.REJECTED:
        return <span className="px-3 py-1 rounded-full bg-red-900/50 text-red-400 border border-red-800 text-sm font-bold flex items-center gap-2"><XCircle size={16} /> RECHAZADA</span>;
      default:
        return <span className="px-3 py-1 rounded-full bg-blue-900/50 text-blue-400 border border-blue-800 text-sm font-bold flex items-center gap-2 animate-pulse"><VoteIcon size={16} /> EN CURSO</span>;
    }
  };

  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-xl overflow-hidden mb-8">
      {/* Header */}
      <div className="p-6 border-b border-slate-800 bg-slate-850/50">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className={`text-xs font-bold px-2 py-0.5 rounded uppercase tracking-widest ${law.type === LawType.CONSTITUTIONAL ? 'bg-purple-900 text-purple-300' : 'bg-slate-700 text-slate-300'}`}>
                {law.type}
              </span>
              <span className="text-slate-500 text-xs">ID: {law.id}</span>
            </div>
            <h2 className="text-2xl font-bold text-white mb-1">{law.title}</h2>
          </div>
          <div className="flex flex-col items-end gap-2">
            {getStatusBadge(law.status)}
            <span className="text-xs text-slate-400">
               Requiere {stats.requiredSeats} escaños
            </span>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Details & Voting */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
            <h3 className="text-sm font-semibold text-slate-400 mb-2 uppercase">Descripción</h3>
            <p className="text-slate-300 leading-relaxed">{law.description}</p>
          </div>

          {/* Voting Area - Only for Legislators if Active */}
          {currentUser.role === UserRole.LEGISLATOR && law.status === LawStatus.ACTIVE && (
            <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <VoteIcon className="text-blue-400" /> Emitir Voto
              </h3>
              
              {userVote ? (
                <div className="text-center p-4 bg-slate-900 rounded border border-slate-800">
                  <p className="text-slate-400 text-sm mb-1">Ya has votado:</p>
                  <p className={`text-xl font-bold ${
                    userVote.option === VoteOption.FOR ? 'text-green-500' :
                    userVote.option === VoteOption.AGAINST ? 'text-red-500' : 'text-yellow-500'
                  }`}>
                    {userVote.option}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Peso del voto: {currentUser.seats} escaños</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  <button 
                    onClick={() => onVote(law.id, VoteOption.FOR)}
                    className="flex items-center justify-center gap-2 p-3 rounded bg-green-900/40 border border-green-800 hover:bg-green-800/60 text-green-400 transition-all font-semibold"
                  >
                    <CheckCircle2 size={18} /> A FAVOR
                  </button>
                  <button 
                    onClick={() => onVote(law.id, VoteOption.AGAINST)}
                    className="flex items-center justify-center gap-2 p-3 rounded bg-red-900/40 border border-red-800 hover:bg-red-800/60 text-red-400 transition-all font-semibold"
                  >
                    <XCircle size={18} /> EN CONTRA
                  </button>
                  <button 
                    onClick={() => onVote(law.id, VoteOption.ABSTAIN)}
                    className="flex items-center justify-center gap-2 p-3 rounded bg-yellow-900/40 border border-yellow-800 hover:bg-yellow-800/60 text-yellow-400 transition-all font-semibold"
                  >
                    <AlertCircle size={18} /> ABSTENCIÓN
                  </button>
                  <p className="text-center text-xs text-slate-500 mt-2">
                    Tu voto representa {currentUser.seats} escaños.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Visuals */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-2 text-center bg-slate-950 p-2 rounded-lg border border-slate-800">
             <div>
                <span className="block text-2xl font-bold text-green-500">{stats.votesFor}</span>
                <span className="text-xs text-slate-500 uppercase">A Favor</span>
             </div>
             <div>
                <span className="block text-2xl font-bold text-red-500">{stats.votesAgainst}</span>
                <span className="text-xs text-slate-500 uppercase">En Contra</span>
             </div>
             <div>
                <span className="block text-2xl font-bold text-yellow-500">{stats.votesAbstain}</span>
                <span className="text-xs text-slate-500 uppercase">Abstención</span>
             </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             {/* Pie Chart */}
            <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 flex flex-col items-center justify-center min-h-[250px]">
               <h4 className="text-xs font-semibold text-slate-400 mb-2 uppercase">Distribución de Votos</h4>
               {pieData.length > 0 ? (
                 <ResponsiveContainer width="100%" height={200}>
                   <PieChart>
                     <Pie
                       data={pieData}
                       cx="50%"
                       cy="50%"
                       innerRadius={60}
                       outerRadius={80}
                       paddingAngle={5}
                       dataKey="value"
                       stroke="none"
                     >
                       {pieData.map((entry, index) => (
                         <Cell key={`cell-${index}`} fill={COLORS[entry.name as VoteOption]} />
                       ))}
                     </Pie>
                     <RechartsTooltip 
                       contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }} 
                       itemStyle={{ color: '#fff' }}
                     />
                     <Legend verticalAlign="bottom" height={36} iconType="circle" />
                   </PieChart>
                 </ResponsiveContainer>
               ) : (
                 <p className="text-slate-600 text-sm">Esperando votos...</p>
               )}
            </div>
            
            {/* Parliament Visualizer */}
            <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 flex flex-col items-center justify-center min-h-[250px]">
               <ParliamentVisualizer 
                  users={allUsers} 
                  votes={votes} 
                  totalSeats={law.totalChamberSeats} 
                />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LawCard;